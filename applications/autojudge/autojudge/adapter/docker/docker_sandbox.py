import io
import logging
import socket
import tarfile
import time
import uuid
from collections.abc import Mapping, Sequence
from typing import Any, cast

from docker import DockerClient
from docker.types import Ulimit

from autojudge.adapter.docker.isolate_meta import IsolateMeta
from autojudge.adapter.docker.language_config import LANGUAGE_CONFIGS
from autojudge.domain.program import Program
from autojudge.domain.run_result import RunResult, RunStatus
from autojudge.port.output.sandbox.compilation_error import CompilationError
from autojudge.port.output.sandbox.sandbox import Sandbox
from autojudge.util.parse_util import _to_float_or_none, _to_int_or_none

logger = logging.getLogger(__name__)


class DockerSandbox(Sandbox):
    """A Docker container running Isolate for one program."""

    CONTAINER_MEMORY_OVERHEAD_MB = 128
    # Wall time of a compilation: compilers run outside Isolate, so without it a
    # slow compilation would hold the worker past the queue's visibility timeout
    COMPILE_TIME_LIMIT_S = 60
    # `timeout` kills the compiler's process group with SIGKILL, and exits 128 + 9
    KILLED_EXIT_CODE = 137
    OUTPUT_LIMIT_KB = 10240
    BOX_PATH = "/var/local/lib/isolate/0/box"
    CGROUP_SETUP_SCRIPT = (
        "set -e; cd /sys/fs/cgroup; mkdir -p init;"
        " for pid in $(cat cgroup.procs); do"
        " echo $pid > init/cgroup.procs 2>/dev/null || true; done;"
        " echo '+memory +pids' > cgroup.subtree_control;"
        " mkdir -p isolate; echo '+memory +pids' > isolate/cgroup.subtree_control;"
        " mkdir -p /run/isolate; echo /sys/fs/cgroup/isolate > /run/isolate/cgroup"
    )

    def __init__(
        self,
        docker_client: DockerClient,
        program: Program,
        version: str,
    ):
        """Create the container of the program, from the images of version."""

        self.docker_client = docker_client
        self.program = program
        self.config = LANGUAGE_CONFIGS[program.language]
        # Isolate limits the program to its memory limit (--cg-mem); the container
        # also fits Isolate itself and the compiler of the language.
        container_memory_limit_mb = max(
            program.memory_limit_mb + self.CONTAINER_MEMORY_OVERHEAD_MB,
            self.config.compile_memory_mb,
        )

        self.container = self.docker_client.containers.create(
            image=f"{self.config.image}:{version}",
            # Unique even for two containers of the same image created at once
            name=f"{self.config.image}.{int(time.time())}.{uuid.uuid4().hex[:8]}",
            command=["sleep", "infinity"],
            detach=True,
            # Automatically remove container on exit
            auto_remove=True,
            # Network isolation
            network_mode="none",
            # Block additional privileges
            security_opt=["no-new-privileges:true"],
            # Deny access to all devices
            device_cgroup_rules=["c *:* m"],
            # Limit process IDs
            pids_limit=64,
            # Limit CPU cores
            nano_cpus=1_000_000_000,
            # Limit memory
            mem_limit=f"{container_memory_limit_mb}m",
            # Limit memory swap
            memswap_limit=f"{container_memory_limit_mb}m",
            # Resource limit configurations
            ulimits=[
                Ulimit(name="fsize", soft=10485760, hard=10485760),
                Ulimit(name="nofile", soft=64, hard=64),
                Ulimit(name="nproc", soft=64, hard=64),
                Ulimit(name="core", soft=0, hard=0),
            ],
            # Run in privileged mode to allow Isolate to set up namespaces and cgroups
            privileged=True,
        )

        logger.info(f"Container created for {self.program.name}")

    def start(self):
        """Start the Docker container and initialize the isolate environment."""

        logger.info(f"Starting container for {self.program.name}")

        self.container.start()
        self._exec(["sh", "-c", self.CGROUP_SETUP_SCRIPT], workdir="/")
        self._exec(["isolate", "--cg", "--init"], workdir="/")
        self._copy(
            content=self.program.code,
            dest_path=self.BOX_PATH,
            filename=self.program.filename,
        )

        logger.info(f"Container started for {self.program.name}")

    def compile(self):
        """Compile the program when its language requires it.

        Raises `CompilationError` when the compiler exits non-zero or is killed for
        exceeding `COMPILE_TIME_LIMIT_S` or the container memory; Docker errors
        propagate unchanged.
        """

        compile_command = (
            self.config.create_compile_command(self.program.filename)
            if self.config.create_compile_command is not None
            else None
        )
        if compile_command is None:
            logger.info(
                "No compile command for %s, skipping compilation.",
                self.program.name,
            )
            return
        logger.info(f"Compiling {self.program.name}")
        exit_code, stdout, stderr = self._exec_raw(
            [
                "timeout",
                "--signal=KILL",
                str(self.COMPILE_TIME_LIMIT_S),
                *compile_command,
            ]
        )
        if exit_code == self.KILLED_EXIT_CODE:
            raise CompilationError(
                f"Compilation exceeded {self.COMPILE_TIME_LIMIT_S} s "
                "or the memory limit"
            )
        if exit_code != 0:
            raise CompilationError(stderr or stdout)
        logger.info(f"Compilation finished for {self.program.name}")

    def run(
        self,
        stdin: str,
        args: Sequence[str] = (),
        files: Mapping[str, bytes] | None = None,
    ) -> RunResult:
        """Run the program with the provided input and return its result.

        `files` are copied to the box, the program's working directory, and
        `args` are appended to the program's run command.
        """

        for filename, content in (files or {}).items():
            self._copy(content=content, dest_path=self.BOX_PATH, filename=filename)

        logger.debug(f"Running code for {self.program.name}")
        isolate_command = [
            "isolate",
            "--cg",
            "--box-id=0",
            "--silent",
            "--processes=64",
            f"--time={self.program.time_limit_ms / 1000}",
            f"--wall-time={self.program.time_limit_ms / 1000 + 1}",
            f"--cg-mem={self.program.memory_limit_mb * 1024}",
            f"--fsize={self.OUTPUT_LIMIT_KB}",
            "--stdout=.stdout",
            "--stderr=.stderr",
            "--meta=/tmp/meta",
            "--run",
            "--",
        ]
        run_command = self.config.create_run_command(
            self.program.filename, self.program.memory_limit_mb
        )
        cmd = isolate_command + run_command + list(args)

        _, _, isolate_stderr = self._exec_raw(cmd, stdin=stdin)
        stdout = self._exec(["cat", ".stdout"])
        stderr = self._exec(["cat", ".stderr"]) or None

        raw_metadata = self._exec(["cat", "/tmp/meta"])
        metadata = {}
        for line in raw_metadata.splitlines():
            if not line.strip():
                continue
            parts = line.split(":", 1)
            if len(parts) != 2:
                continue
            metadata[parts[0].strip()] = parts[1].strip()

        logger.info(
            "Execution completed for %s. meta: %s",
            self.program.name,
            metadata,
        )
        logger.debug(
            "Execution output for %s. stdout: %s. stderr: %s",
            self.program.name,
            (stdout or "")[:100],
            (stderr or "")[:100],
        )

        meta = IsolateMeta(
            exit_code=_to_int_or_none(metadata.get("exitcode")),
            max_rss=_to_int_or_none(metadata.get("max-rss")) or 0,
            cg_mem=_to_int_or_none(metadata.get("cg-mem")),
            cg_oom_killed=metadata.get("cg-oom-killed") == "1",
            status=metadata.get("status"),
            time=_to_float_or_none(metadata.get("time")) or 0.0,
            time_wall=_to_float_or_none(metadata.get("time-wall")) or 0.0,
        )

        if meta.status == IsolateMeta.Status.XX:
            raise RuntimeError(f"Sandbox internal error: {meta} {isolate_stderr}")

        return RunResult(
            exit_code=meta.exit_code or 0,
            status=self._parse_status(meta, stderr),
            cpu_time_ms=int((meta.time or 0) * 1000),
            clock_time_ms=int((meta.time_wall or 0) * 1000),
            peak_memory_kb=meta.cg_mem or meta.max_rss or 0,
            stdout=stdout,
            stderr=stderr,
        )

    def kill(self):
        """Forcefully remove the Docker container associated with this program."""

        self.container.remove(force=True)

    def _copy(self, content: bytes, dest_path: str, filename: str):
        """Copy content to the Docker container as a file readable by everyone."""

        info = tarfile.TarInfo(name=filename)
        info.size = len(content)
        info.mode = 0o644
        info.mtime = int(time.time())
        stream = io.BytesIO()
        with tarfile.open(fileobj=stream, mode="w") as tar:
            tar.addfile(info, io.BytesIO(content))
        stream.seek(0)
        self.container.put_archive(path=dest_path, data=stream.read())

    def _exec(
        self, cmd: list[str], stdin: str | None = None, workdir: str = BOX_PATH
    ) -> str:
        """Execute a container command and return its standard output."""

        exit_code, stdout, stderr = self._exec_raw(cmd, stdin=stdin, workdir=workdir)
        if exit_code != 0:
            raise Exception(stderr)
        return stdout

    def _exec_raw(
        self, cmd: list[str], stdin: str | None = None, workdir: str = BOX_PATH
    ) -> tuple[int, str, str]:
        """Execute a container command and return its exit code and output."""

        api = self.docker_client.api
        exec_id = api.exec_create(
            self.container.id,
            cmd,
            stdin=stdin is not None,
            stdout=True,
            stderr=True,
            workdir=workdir,
        )["Id"]

        sock = api.exec_start(exec_id, socket=True)
        raw_sock: socket.socket = cast(Any, sock)._sock
        if stdin is not None:
            raw_sock.sendall(stdin.encode())
        raw_sock.shutdown(socket.SHUT_WR)

        # bytearray grows in place: appending to bytes copies the whole buffer each
        # time, which takes quadratic time for outputs near the 10 MiB limit
        raw_output = bytearray()
        while True:
            chunk = raw_sock.recv(4096)
            if not chunk:
                break
            raw_output += chunk
        sock.close()

        stdout_bytes, stderr_bytes = self._demux(bytes(raw_output))
        exit_code = api.exec_inspect(exec_id)["ExitCode"]

        stdout = stdout_bytes.decode(errors="replace")
        stderr = stderr_bytes.decode(errors="replace")
        return exit_code, stdout, stderr

    def _demux(self, raw_output: bytes) -> tuple[bytes, bytes]:
        """Split Docker's multiplexed output into stdout and stderr."""

        stdout = bytearray()
        stderr = bytearray()
        offset = 0
        while offset + 8 <= len(raw_output):
            stream_type = raw_output[offset]
            size = int.from_bytes(raw_output[offset + 4 : offset + 8], "big")
            start = offset + 8
            end = start + size
            payload = raw_output[start:end]
            if stream_type == 2:
                stderr.extend(payload)
            else:
                stdout.extend(payload)
            offset = end
        return bytes(stdout), bytes(stderr)

    def _parse_status(
        self,
        isolate_meta: IsolateMeta,
        stderr: str | None,
    ) -> RunStatus:
        """Map Isolate's metadata and stderr to a result status."""

        if isolate_meta.status == IsolateMeta.Status.XX:
            raise RuntimeError(f"Sandbox internal error: {isolate_meta}")

        if isolate_meta.status is not None:
            if isolate_meta.cg_oom_killed:
                return RunStatus.MLE

            mle_patterns = [
                "std::bad_alloc",
                "java.lang.OutOfMemoryError",
                "node::OOMErrorHandler",
                "MemoryError",
            ]
            if any(pattern in (stderr or "") for pattern in mle_patterns):
                return RunStatus.MLE

            if isolate_meta.status == IsolateMeta.Status.TO:
                return RunStatus.TLE

            return RunStatus.RE

        return RunStatus.OK

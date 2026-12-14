import io
import struct
import tarfile
from test.unit import builders
from typing import Any
from unittest.mock import MagicMock, patch

import pytest

from autojudge.adapter.docker.docker_sandbox import DockerSandbox
from autojudge.adapter.docker.docker_sandbox_factory import (
    DockerSandboxFactory,
)
from autojudge.adapter.docker.isolate_meta import IsolateMeta
from autojudge.domain.language import Language
from autojudge.domain.run_result import RunStatus
from autojudge.port.output.sandbox.compilation_error import CompilationError


@pytest.fixture
def program():
    return builders.program()


@pytest.fixture
def docker_client():
    return MagicMock()


@pytest.fixture
def sandbox(program, docker_client):
    return DockerSandbox(docker_client, program, "latest")


def frame(stream_type: int, payload: bytes) -> bytes:
    return struct.pack(">BxxxI", stream_type, len(payload)) + payload


def meta(**kwargs):
    data: dict[str, Any] = dict(
        exit_code=0, max_rss=0, status=None, time=0.0, time_wall=0.0
    )
    data.update(kwargs)
    return IsolateMeta(**data)


def test_init_creates_container_with_limits(program, docker_client, sandbox):
    kwargs = docker_client.containers.create.call_args.kwargs

    assert kwargs["image"] == "forseti-sb-python312:latest"
    assert kwargs["network_mode"] == "none"
    assert kwargs["mem_limit"] == "256m"
    assert kwargs["memswap_limit"] == "256m"


def test_init_gives_the_container_the_compile_memory_of_the_language(docker_client):
    DockerSandbox(
        docker_client,
        builders.program(
            language=Language.KOTLIN_2, filename="main.kt", memory_limit_mb=64
        ),
        "latest",
    )

    kwargs = docker_client.containers.create.call_args.kwargs
    assert kwargs["image"] == "forseti-sb-kotlin2:latest"
    assert kwargs["mem_limit"] == "768m"
    assert kwargs["memswap_limit"] == "768m"


def test_init_keeps_the_memory_limit_when_above_the_compile_memory(docker_client):
    DockerSandbox(
        docker_client,
        builders.program(
            language=Language.KOTLIN_2, filename="main.kt", memory_limit_mb=1024
        ),
        "latest",
    )

    kwargs = docker_client.containers.create.call_args.kwargs
    assert kwargs["mem_limit"] == "1152m"


def test_start_initializes_isolate_and_copies_code(sandbox):
    with patch.object(sandbox, "_exec") as exec_:
        sandbox.start()

    sandbox.container.start.assert_called_once()
    setup, init = exec_.call_args_list
    assert setup.args[0][:2] == ["sh", "-c"]
    assert "cgroup.subtree_control" in setup.args[0][2]
    assert init.args[0] == ["isolate", "--cg", "--init"]
    put = sandbox.container.put_archive.call_args.kwargs
    assert put["path"] == "/var/local/lib/isolate/0/box"
    with tarfile.open(fileobj=io.BytesIO(put["data"])) as tar:
        (member,) = tar.getmembers()
        assert (member.name, member.mode) == ("main.py", 0o644)
        file = tar.extractfile(member)
        assert file is not None
        assert file.read() == b"print(1)"


def test_factory_creates_sandbox_from_versioned_image(program, docker_client):
    sandbox = DockerSandboxFactory(docker_client, "1.2.3").create(program)

    assert isinstance(sandbox, DockerSandbox)
    assert sandbox.program == program
    image = docker_client.containers.create.call_args.kwargs["image"]
    assert image == "forseti-sb-python312:1.2.3"


def test_compile_skipped_without_compile_command(sandbox):
    with patch.object(sandbox, "_exec_raw") as exec_raw:
        sandbox.compile()

    exec_raw.assert_not_called()


@pytest.fixture
def java_sandbox(docker_client):
    program = builders.program(
        language=Language.JAVA_21, filename="Main.java", code=b""
    )
    return DockerSandbox(docker_client, program, "latest")


def test_compile_executes_command_under_a_time_limit(java_sandbox):
    with patch.object(java_sandbox, "_exec_raw", return_value=(0, "", "")) as exec_raw:
        java_sandbox.compile()

    exec_raw.assert_called_once_with(
        ["timeout", "--signal=KILL", "60", "javac", "Main.java"]
    )


def test_compile_raises_compilation_error_when_the_compiler_fails(java_sandbox):
    with (
        patch.object(java_sandbox, "_exec_raw", return_value=(1, "", "error: ';'")),
        pytest.raises(CompilationError, match="error: ';'"),
    ):
        java_sandbox.compile()


def test_compile_raises_compilation_error_when_the_compiler_is_killed(java_sandbox):
    with (
        patch.object(java_sandbox, "_exec_raw", return_value=(137, "", "")),
        pytest.raises(CompilationError, match="exceeded 60 s"),
    ):
        java_sandbox.compile()


def test_compile_propagates_docker_errors(java_sandbox):
    # Only a compiler that ran is a compilation error
    with (
        patch.object(java_sandbox, "_exec_raw", side_effect=ConnectionError("gone")),
        pytest.raises(ConnectionError),
    ):
        java_sandbox.compile()


def test_kill_removes_container(sandbox):
    sandbox.kill()

    sandbox.container.remove.assert_called_once_with(force=True)


def test_demux_splits_streams(sandbox):
    raw = frame(1, b"out1") + frame(2, b"err") + frame(1, b"out2")

    assert sandbox._demux(raw) == (b"out1out2", b"err")


def test_demux_ignores_trailing_garbage(sandbox):
    assert sandbox._demux(frame(1, b"ok") + b"xx") == (b"ok", b"")


def test_parse_status_ok(sandbox):
    assert sandbox._parse_status(meta(), None) == RunStatus.OK


def test_parse_status_internal_error(sandbox):
    with pytest.raises(RuntimeError):
        sandbox._parse_status(meta(status="XX"), None)


def test_parse_status_tle(sandbox):
    assert sandbox._parse_status(meta(status="TO"), None) == RunStatus.TLE


def test_parse_status_runtime_error(sandbox):
    assert sandbox._parse_status(meta(status="RE"), "boom") == RunStatus.RE


def test_parse_status_mle_by_cgroup_oom_kill(sandbox):
    result = sandbox._parse_status(meta(status="SG", cg_oom_killed=True), None)

    assert result == RunStatus.MLE


@pytest.mark.parametrize("pattern", ["std::bad_alloc", "MemoryError"])
def test_parse_status_mle_by_stderr(sandbox, pattern):
    assert sandbox._parse_status(meta(status="RE"), pattern) == RunStatus.MLE


def test_run_success(sandbox):
    raw_meta = "time:0.012\ntime-wall:0.05\nmax-rss:3000\ncg-mem:2000\n\nbadline\n"
    with (
        patch.object(sandbox, "_exec_raw", return_value=(0, "", "")) as exec_raw,
        patch.object(sandbox, "_exec", side_effect=["42\n", "", raw_meta]),
    ):
        result = sandbox.run("input")

    cmd = exec_raw.call_args.args[0]
    assert exec_raw.call_args.kwargs == {"stdin": "input"}
    assert "--cg" in cmd
    assert "--cg-mem=131072" in cmd
    assert "--time=1.0" in cmd
    assert "--wall-time=2.0" in cmd
    assert "--fsize=10240" in cmd
    assert "--stdout=.stdout" in cmd
    assert result.status == RunStatus.OK
    assert result.stdout == "42\n"
    assert result.stderr is None
    assert result.cpu_time_ms == 12
    assert result.clock_time_ms == 50
    assert result.peak_memory_kb == 2000


def test_run_failure_captures_stderr(sandbox):
    raw_meta = "status:RE\nexitcode:1\n"
    with (
        patch.object(sandbox, "_exec_raw", return_value=(1, "", "")),
        patch.object(sandbox, "_exec", side_effect=["", "trace", raw_meta]),
    ):
        result = sandbox.run("")

    assert result.status == RunStatus.RE
    assert result.stderr == "trace"
    assert result.stdout == ""
    assert result.exit_code == 1


def test_run_mle_when_cgroup_oom_killed(sandbox):
    raw_meta = "status:SG\nexitsig:9\ncg-mem:131072\ncg-oom-killed:1\n"
    with (
        patch.object(sandbox, "_exec_raw", return_value=(1, "", "")),
        patch.object(sandbox, "_exec", side_effect=["", "", raw_meta]),
    ):
        result = sandbox.run("")

    assert result.status == RunStatus.MLE
    assert result.peak_memory_kb == 131072


def test_run_internal_error_raises_with_isolate_stderr(sandbox):
    with (
        patch.object(sandbox, "_exec_raw", return_value=(2, "", "cgroup missing")),
        patch.object(sandbox, "_exec", side_effect=["", "", "status:XX\n"]),
    ):
        with pytest.raises(RuntimeError, match="cgroup missing"):
            sandbox.run("")


def test_exec_raises_on_non_zero_exit(sandbox):
    with patch.object(sandbox, "_exec_raw", return_value=(1, "", "failed")):
        with pytest.raises(Exception, match="failed"):
            sandbox._exec(["false"])


def test_init_names_containers_uniquely(docker_client):
    DockerSandbox(docker_client, builders.program(), "latest")
    DockerSandbox(docker_client, builders.program(), "latest")

    first, second = docker_client.containers.create.call_args_list
    assert first.kwargs["name"] != second.kwargs["name"]


def test_run_copies_files_and_passes_args(sandbox):
    with (
        patch.object(sandbox, "_exec_raw", return_value=(0, "", "")) as exec_raw,
        patch.object(
            sandbox, "_exec", side_effect=["", "", "status:RE\nexitcode:42\n"]
        ),
    ):
        result = sandbox.run("", args=("input", "output"), files={"input": b"1 2"})

    cmd = exec_raw.call_args.args[0]
    assert cmd[-4:] == ["/usr/bin/python3", "/box/main.py", "input", "output"]
    put = sandbox.container.put_archive.call_args.kwargs
    assert put["path"] == "/var/local/lib/isolate/0/box"
    with tarfile.open(fileobj=io.BytesIO(put["data"])) as tar:
        (member,) = tar.getmembers()
        assert member.name == "input"
        file = tar.extractfile(member)
        assert file is not None
        assert file.read() == b"1 2"
    assert result.status == RunStatus.RE
    assert result.exit_code == 42


class FakeSocket:
    """Returns data in the 4 KiB chunks DockerSandbox asks for."""

    def __init__(self, data: bytes):
        self.data = memoryview(data)
        self.position = 0

    def sendall(self, _data):
        pass

    def shutdown(self, _how):
        pass

    def recv(self, size: int) -> bytes:
        chunk = bytes(self.data[self.position : self.position + size])
        self.position += len(chunk)
        return chunk


def test_exec_raw_reads_large_output_in_linear_time(sandbox, docker_client):
    import time

    stdout = b"x" * (20 * 1024 * 1024)
    sock = MagicMock()
    sock._sock = FakeSocket(frame(1, stdout) + frame(2, b"err"))
    docker_client.api.exec_create.return_value = {"Id": "exec"}
    docker_client.api.exec_start.return_value = sock
    docker_client.api.exec_inspect.return_value = {"ExitCode": 0}

    started = time.perf_counter()
    exit_code, out, err = sandbox._exec_raw(["cat"])
    elapsed = time.perf_counter() - started

    assert exit_code == 0
    assert len(out) == len(stdout)
    assert err == "err"
    # Appending each chunk to bytes copied the whole buffer every time, taking
    # several seconds for 20 MiB
    assert elapsed < 2

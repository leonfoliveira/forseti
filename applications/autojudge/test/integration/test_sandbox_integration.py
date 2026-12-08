import time

import pytest

from autojudge.sandbox.docker_sandbox_container import DockerSandboxContainer
from autojudge.sandbox.language_config import SubmissionLanguage
from autojudge.sandbox.models import RunResult
from autojudge.schema.submission_schema import SubmissionSchema

pytestmark = pytest.mark.usefixtures("python_sandbox_image")


def run_python(tmp_path, code, stdin="", time_limit_ms=2000):
    code_file = tmp_path / "code"
    code_file.write_text(code)
    submission = SubmissionSchema(
        submissionId="sub-1",
        language=SubmissionLanguage.PYTHON_312,
        codeId="code",
        codeFilename="main.py",
        timeLimitMs=time_limit_ms,
        memoryLimitMb=128,
        testCasesId="tc",
    )
    sandbox = DockerSandboxContainer(submission, code_file)
    try:
        sandbox.start()
        sandbox.compile()
        return sandbox.run(stdin)
    finally:
        sandbox.kill()


def test_runs_code_with_stdin(tmp_path):
    result = run_python(tmp_path, "print(int(input()) * 2)", stdin="21\n")

    assert result.status == RunResult.Status.OK
    assert result.stdout.strip() == "42"


def test_runtime_error(tmp_path):
    result = run_python(tmp_path, "raise Exception('boom')")

    assert result.status == RunResult.Status.RE


def test_time_limit_exceeded(tmp_path):
    result = run_python(tmp_path, "while True: pass", time_limit_ms=500)

    assert result.status == RunResult.Status.TLE


# Hostile submissions: the sandbox executes arbitrary code, so each of these
# asserts that an isolation or resource limit holds against a real program.


def test_network_is_unreachable(tmp_path):
    code = """
import socket
try:
    socket.create_connection(("1.1.1.1", 53), timeout=1)
    print("connected")
except OSError as e:
    print("blocked", type(e).__name__)
"""
    result = run_python(tmp_path, code)

    assert result.status == RunResult.Status.OK
    assert result.stdout.startswith("blocked"), result.stdout


def test_process_count_is_limited(tmp_path):
    code = """
import os, time
children = 0
try:
    for _ in range(500):
        pid = os.fork()
        if pid == 0:
            time.sleep(5)
            os._exit(0)
        children += 1
except OSError:
    pass
print(children, flush=True)
os._exit(0)
"""
    result = run_python(tmp_path, code)

    assert result.status == RunResult.Status.OK, result
    assert int(result.stdout.strip()) < 64


def test_output_size_is_limited(tmp_path):
    output_limit = DockerSandboxContainer.OUTPUT_LIMIT_KB * 1024
    code = f"""
import sys
chunk = "x" * 1024 * 1024
for _ in range({output_limit // (1024 * 1024) * 2}):
    sys.stdout.write(chunk)
sys.stdout.flush()
"""
    result = run_python(tmp_path, code)

    assert result.status == RunResult.Status.RE
    assert len(result.stdout) <= output_limit


def test_system_files_are_read_only(tmp_path):
    code = """
for path in ("/etc/passwd", "/usr/bin/forseti", "/app/forseti"):
    try:
        open(path, "a").close()
        print("writable", path)
    except OSError:
        print("denied", path)
"""
    result = run_python(tmp_path, code)

    assert result.status == RunResult.Status.OK
    assert "writable" not in result.stdout, result.stdout


def test_runs_without_root_privileges(tmp_path):
    code = """
import os
print(os.getuid(), os.geteuid())
try:
    os.setuid(0)
    print("escalated")
except PermissionError:
    print("denied")
"""
    result = run_python(tmp_path, code)

    uid, euid, outcome = result.stdout.split()
    assert uid != "0" and euid != "0"
    assert outcome == "denied"


def test_box_only_exposes_the_submission(tmp_path):
    result = run_python(tmp_path, "import os; print(sorted(os.listdir('.')))")

    # .stdout and .stderr are Isolate's redirections of the run itself
    assert result.status == RunResult.Status.OK
    assert result.stdout.strip() == "['.stderr', '.stdout', 'main.py']"


def test_sleeping_is_limited_by_wall_time(tmp_path):
    result = run_python(tmp_path, "import time; time.sleep(30)", time_limit_ms=500)

    assert result.status == RunResult.Status.TLE
    assert result.clock_time_ms < 5000


def test_background_processes_do_not_outlive_the_run(tmp_path):
    code = """
import os, time
if os.fork() == 0:
    os.setsid()
    time.sleep(30)
    os._exit(0)
print("parent done")
"""
    started = time.monotonic()
    result = run_python(tmp_path, code, time_limit_ms=1000)

    assert result.stdout.strip() == "parent done"
    assert time.monotonic() - started < 15

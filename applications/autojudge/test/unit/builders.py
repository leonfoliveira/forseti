from typing import Any

from autojudge.domain.answer import Answer
from autojudge.domain.judge_result import JudgeResult
from autojudge.domain.language import Language
from autojudge.domain.program import Program
from autojudge.domain.run_result import RunResult, RunStatus
from autojudge.domain.submission import Submission


def submission(**overrides) -> Submission:
    data: dict[str, Any] = dict(
        submission_id="sub-1",
        judging_id="judging-1",
        language=Language.PYTHON_312,
        code_id="code-1",
        code_filename="main.py",
        time_limit_ms=1000,
        memory_limit_mb=128,
        test_cases_id="tc-1",
    )
    data.update(overrides)
    return Submission(**data)


def program(**overrides) -> Program:
    data: dict[str, Any] = dict(
        name="submission sub-1",
        language=Language.PYTHON_312,
        filename="main.py",
        code=b"print(1)",
        time_limit_ms=1000,
        memory_limit_mb=128,
    )
    data.update(overrides)
    return Program(**data)


def run_result(
    status=RunStatus.OK,
    stdout: str | None = "1\n",
    cpu_time_ms=1,
    clock_time_ms=1,
    peak_memory_kb=1,
    exit_code=0,
    stderr: str | None = None,
) -> RunResult:
    return RunResult(
        exit_code=exit_code,
        status=status,
        cpu_time_ms=cpu_time_ms,
        clock_time_ms=clock_time_ms,
        peak_memory_kb=peak_memory_kb,
        stdout=stdout,
        stderr=stderr,
    )


def judge_result(**overrides) -> JudgeResult:
    data: dict[str, Any] = dict(
        answer=Answer.ACCEPTED,
        total_test_cases=1,
        approved_test_cases=1,
        max_cpu_time_ms=1,
        max_clock_time_ms=1,
        max_peak_memory_kb=1,
        output_id=None,
    )
    data.update(overrides)
    return JudgeResult(**data)

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from autojudge.domain.answer import Answer
from autojudge.domain.run_result import RunStatus


@dataclass(frozen=True)
class TestCaseOutput:
    """The run of one test case, stored as part of the submission's output."""

    __test__ = False  # Not a pytest test class

    name: str
    exit_code: int
    status: RunStatus
    cpu_time_ms: int
    clock_time_ms: int
    peak_memory_kb: int
    stdin: str
    stdout: Optional[str]
    stderr: Optional[str]
    expected_stdout: Optional[str]
    answer: Answer
    checker_output: Optional[str] = None
    """The stdout and stderr of the CUSTOM checker for this run, if it ran."""


@dataclass(frozen=True)
class JudgeResult:
    """The verdict of a submission."""

    answer: Answer
    total_test_cases: int
    approved_test_cases: int
    max_cpu_time_ms: Optional[int]
    max_clock_time_ms: Optional[int]
    max_peak_memory_kb: Optional[int]
    output_id: Optional[str]

    @classmethod
    def compilation_error(cls) -> JudgeResult:
        """A submission that did not compile: no test case is run."""

        return cls(
            answer=Answer.COMPILATION_ERROR,
            total_test_cases=0,
            approved_test_cases=0,
            max_cpu_time_ms=None,
            max_clock_time_ms=None,
            max_peak_memory_kb=None,
            output_id=None,
        )

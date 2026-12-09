from autojudge.domain.answer import Answer
from autojudge.domain.judge_result import JudgeResult


def test_compilation_error_runs_no_test_case():
    assert JudgeResult.compilation_error() == JudgeResult(
        answer=Answer.COMPILATION_ERROR,
        total_test_cases=0,
        approved_test_cases=0,
        max_cpu_time_ms=None,
        max_clock_time_ms=None,
        max_peak_memory_kb=None,
        details_id=None,
    )

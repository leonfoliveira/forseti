from autojudge.domain.answer import Answer
from autojudge.domain.run_result import RunResult, RunStatus


def evaluate(result: RunResult, expected_stdout: str) -> Answer:
    """Evaluate a single run result against the expected output.

    Outputs are compared after trimming leading and trailing whitespace only.
    """

    if result.status == RunStatus.OK:
        if (result.stdout or "").strip() == expected_stdout.strip():
            return Answer.ACCEPTED
        return Answer.WRONG_ANSWER
    if result.status == RunStatus.TLE:
        return Answer.TIME_LIMIT_EXCEEDED
    if result.status == RunStatus.MLE:
        return Answer.MEMORY_LIMIT_EXCEEDED
    return Answer.RUNTIME_ERROR

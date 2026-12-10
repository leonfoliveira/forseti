import re

from autojudge.domain.answer import Answer
from autojudge.domain.checker import Checker, CheckerType
from autojudge.domain.run_result import RunResult, RunStatus

_NUMBER = re.compile(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?")


def evaluate(
    result: RunResult, expected_stdout: str, checker: Checker = Checker()
) -> Answer:
    """Evaluate a single run result against the expected output.

    Outputs are compared token by token, where tokens are separated by any
    whitespace (spaces, tabs, line breaks, including \\r\\n), as the default ICPC
    output validator does. With the FLOAT checker, numeric tokens are accepted
    within the checker's absolute or relative tolerance.
    """

    if result.status == RunStatus.OK:
        if outputs_match(result.stdout or "", expected_stdout, checker):
            return Answer.ACCEPTED
        return Answer.WRONG_ANSWER
    return failed_run_answer(result)


def failed_run_answer(result: RunResult) -> Answer:
    """The verdict of a run that did not end OK, whatever the checker."""

    if result.status == RunStatus.TLE:
        return Answer.TIME_LIMIT_EXCEEDED
    if result.status == RunStatus.MLE:
        return Answer.MEMORY_LIMIT_EXCEEDED
    return Answer.RUNTIME_ERROR


def outputs_match(output: str, expected: str, checker: Checker) -> bool:
    """Whether the output matches the expected output under the checker."""

    output_tokens = output.split()
    expected_tokens = expected.split()
    if len(output_tokens) != len(expected_tokens):
        return False
    tolerance = checker.float_tolerance
    # Checker guarantees a tolerance for FLOAT; the check narrows its type
    if checker.type == CheckerType.FLOAT and tolerance is not None:
        return all(
            _float_tokens_match(token, expected_token, tolerance)
            for token, expected_token in zip(output_tokens, expected_tokens)
        )
    return output_tokens == expected_tokens


def _float_tokens_match(token: str, expected: str, tolerance: float) -> bool:
    """Compare numerically when the expected token is a number, exactly otherwise."""

    if not _NUMBER.fullmatch(expected):
        return token == expected
    if not _NUMBER.fullmatch(token):
        return False
    value, expected_value = float(token), float(expected)
    error = abs(value - expected_value)
    return error <= tolerance or error <= tolerance * abs(expected_value)

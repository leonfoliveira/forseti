from test.unit.builders import run_result

import pytest

from autojudge.domain.answer import Answer
from autojudge.domain.judging import evaluate
from autojudge.domain.run_result import RunStatus


@pytest.mark.parametrize(
    "result,expected",
    [
        (run_result(stdout=" 1 \n"), Answer.ACCEPTED),
        (run_result(stdout="2"), Answer.WRONG_ANSWER),
        (run_result(stdout=None), Answer.WRONG_ANSWER),
        (run_result(RunStatus.TLE), Answer.TIME_LIMIT_EXCEEDED),
        (run_result(RunStatus.MLE), Answer.MEMORY_LIMIT_EXCEEDED),
        (run_result(RunStatus.RE), Answer.RUNTIME_ERROR),
    ],
)
def test_evaluate(result, expected):
    assert evaluate(result, "1") == expected


def test_evaluate_trims_expected_output():
    assert evaluate(run_result(stdout="1"), "\n1 \n") == Answer.ACCEPTED


def test_evaluate_keeps_inner_whitespace():
    assert evaluate(run_result(stdout="1  2"), "1 2") == Answer.WRONG_ANSWER

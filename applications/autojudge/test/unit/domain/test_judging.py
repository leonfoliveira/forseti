from test.unit.builders import run_result

import pytest

from autojudge.domain.answer import Answer
from autojudge.domain.checker import Checker, CheckerType
from autojudge.domain.judging import evaluate
from autojudge.domain.run_result import RunStatus

FLOAT = Checker(type=CheckerType.FLOAT, float_tolerance=1e-6)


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


@pytest.mark.parametrize(
    "stdout",
    [
        "1 2\n3",
        "1 2 \n3 \n",
        "1 2\r\n3\r\n",
        "1  2\n\n\n3",
        "\t1\t2\t3",
        "\n1 2\n3\n\n",
    ],
)
def test_evaluate_compares_tokens_ignoring_whitespace(stdout):
    assert evaluate(run_result(stdout=stdout), "1 2\n3\n") == Answer.ACCEPTED


@pytest.mark.parametrize("stdout", ["1 2", "1 2 3 4", "1 3 2", "12 3", ""])
def test_evaluate_rejects_different_tokens(stdout):
    assert evaluate(run_result(stdout=stdout), "1 2 3") == Answer.WRONG_ANSWER


def test_evaluate_is_case_sensitive():
    assert evaluate(run_result(stdout="yes"), "YES") == Answer.WRONG_ANSWER


def test_evaluate_with_tokens_compares_numbers_exactly():
    assert evaluate(run_result(stdout="0.5000001"), "0.5") == Answer.WRONG_ANSWER
    assert evaluate(run_result(stdout="1.0"), "1") == Answer.WRONG_ANSWER


def test_evaluate_with_empty_expected_output_accepts_only_whitespace():
    assert evaluate(run_result(stdout=" \n"), "") == Answer.ACCEPTED
    assert evaluate(run_result(stdout="0"), "") == Answer.WRONG_ANSWER


@pytest.mark.parametrize(
    "stdout,expected",
    [
        ("0.3333334", "0.333333"),  # absolute error 4e-7
        ("0.000001", "0"),  # absolute error 1e-6, on the limit
        ("1000000.5", "1000000"),  # relative error 5e-7
        ("1e-7", "0"),
        ("1.0", "1"),
        ("+2", "2"),
        (".5", "0.5"),
        ("2.5E3", "2500"),
    ],
)
def test_evaluate_with_float_accepts_numbers_within_tolerance(stdout, expected):
    assert evaluate(run_result(stdout=stdout), expected, FLOAT) == Answer.ACCEPTED


@pytest.mark.parametrize(
    "stdout,expected",
    [
        ("0.333335", "0.333333"),  # absolute error 2e-6
        ("1000002", "1000000"),  # relative error 2e-6
        ("-1", "1"),
        ("abc", "1"),
        ("nan", "1"),
        ("inf", "1"),
        ("1_0", "10"),
    ],
)
def test_evaluate_with_float_rejects_numbers_out_of_tolerance(stdout, expected):
    assert evaluate(run_result(stdout=stdout), expected, FLOAT) == Answer.WRONG_ANSWER


def test_evaluate_with_float_compares_other_tokens_exactly():
    assert evaluate(run_result(stdout="Case 1: 0.5"), "Case 1: 0.5000001", FLOAT) == (
        Answer.ACCEPTED
    )
    assert evaluate(run_result(stdout="case 1: 0.5"), "Case 1: 0.5", FLOAT) == (
        Answer.WRONG_ANSWER
    )
    assert evaluate(run_result(stdout="nan"), "nan", FLOAT) == Answer.ACCEPTED


def test_evaluate_with_float_requires_same_number_of_tokens():
    assert evaluate(run_result(stdout="1 2"), "1 2 3", FLOAT) == Answer.WRONG_ANSWER

import pytest

from autojudge.domain.checker import Checker, CheckerType


def test_defaults_to_tokens():
    assert Checker() == Checker(type=CheckerType.TOKENS, float_tolerance=None)


def test_float_accepts_a_positive_tolerance():
    assert Checker(type=CheckerType.FLOAT, float_tolerance=1e-6).float_tolerance == 1e-6


@pytest.mark.parametrize("tolerance", [None, 0, -1e-6])
def test_float_requires_a_positive_tolerance(tolerance):
    with pytest.raises(ValueError):
        Checker(type=CheckerType.FLOAT, float_tolerance=tolerance)


def test_tokens_rejects_a_tolerance():
    with pytest.raises(ValueError):
        Checker(type=CheckerType.TOKENS, float_tolerance=1e-6)

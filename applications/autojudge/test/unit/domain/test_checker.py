import pytest

from autojudge.domain.checker import Checker, CheckerType, CustomChecker
from autojudge.domain.language import Language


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


CUSTOM = CustomChecker(
    code_id="checker-1", filename="checker.py", language=Language.PYTHON_312
)


def test_custom_accepts_its_program():
    assert Checker(type=CheckerType.CUSTOM, custom=CUSTOM).custom == CUSTOM


def test_custom_requires_its_program():
    with pytest.raises(ValueError):
        Checker(type=CheckerType.CUSTOM)


def test_custom_rejects_a_tolerance():
    with pytest.raises(ValueError):
        Checker(type=CheckerType.CUSTOM, float_tolerance=1e-6, custom=CUSTOM)


@pytest.mark.parametrize("checker_type", [CheckerType.TOKENS, CheckerType.FLOAT])
def test_other_checkers_reject_a_program(checker_type):
    tolerance = 1e-6 if checker_type == CheckerType.FLOAT else None
    with pytest.raises(ValueError):
        Checker(type=checker_type, float_tolerance=tolerance, custom=CUSTOM)

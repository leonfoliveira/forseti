from test.unit import builders

import pytest
from pydantic import ValidationError

from autojudge.domain.checker import Checker, CheckerType, CustomChecker
from autojudge.domain.language import Language
from autojudge.worker.submission_message import SubmissionMessage


def make_body(**overrides):
    body = {
        "submissionId": "sub-1",
        "judgingId": "judging-1",
        "language": "PYTHON_312",
        "codeId": "code-1",
        "codeFilename": "main.py",
        "timeLimitMs": 1000,
        "memoryLimitMb": 128,
        "testCasesId": "tc-1",
        "checkerType": "TOKENS",
        "floatTolerance": None,
        "checkerId": None,
        "checkerFilename": None,
        "checkerLanguage": None,
    }
    body.update(overrides)
    return body


def test_parses_aliases_into_a_submission():
    submission = SubmissionMessage(**make_body()).to_domain()

    assert submission == builders.submission()
    assert submission.language is Language.PYTHON_312


def test_rejects_unknown_languages():
    with pytest.raises(ValidationError):
        SubmissionMessage(**make_body(language="COBOL"))


def test_parses_the_float_checker():
    submission = SubmissionMessage(
        **make_body(checkerType="FLOAT", floatTolerance=1e-6)
    ).to_domain()

    assert submission.checker == Checker(type=CheckerType.FLOAT, float_tolerance=1e-6)


@pytest.mark.parametrize(
    "checker_type,float_tolerance",
    [("FLOAT", None), ("FLOAT", 0), ("TOKENS", 1e-6), ("TESTLIB", None)],
)
def test_rejects_invalid_checkers(checker_type, float_tolerance):
    with pytest.raises(ValidationError):
        SubmissionMessage(
            **make_body(checkerType=checker_type, floatTolerance=float_tolerance)
        )


@pytest.mark.parametrize(
    "field",
    [
        "checkerType",
        "floatTolerance",
        "checkerId",
        "checkerFilename",
        "checkerLanguage",
    ],
)
def test_requires_the_checker_fields(field):
    body = make_body()
    del body[field]
    with pytest.raises(ValidationError):
        SubmissionMessage(**body)


CUSTOM_FIELDS = {
    "checkerType": "CUSTOM",
    "checkerId": "checker-1",
    "checkerFilename": "checker.cpp",
    "checkerLanguage": "CPP_17",
}


def test_parses_the_custom_checker():
    submission = SubmissionMessage(**make_body(**CUSTOM_FIELDS)).to_domain()

    assert submission.checker == Checker(
        type=CheckerType.CUSTOM,
        custom=CustomChecker(
            code_id="checker-1", filename="checker.cpp", language=Language.CPP_17
        ),
    )


@pytest.mark.parametrize(
    "overrides",
    [
        {"checkerId": None},
        {"checkerFilename": None},
        {"checkerLanguage": None},
        {"checkerType": "TOKENS"},
        {"floatTolerance": 1e-6},
        {"checkerLanguage": "COBOL"},
    ],
)
def test_rejects_invalid_custom_checkers(overrides):
    with pytest.raises(ValidationError):
        SubmissionMessage(**make_body(**{**CUSTOM_FIELDS, **overrides}))

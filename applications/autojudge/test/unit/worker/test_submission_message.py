from test.unit import builders

import pytest
from pydantic import ValidationError

from autojudge.domain.checker import Checker, CheckerType
from autojudge.domain.language import Language
from autojudge.worker.submission_message import SubmissionMessage


def make_body(**overrides):
    body = {
        "submissionId": "sub-1",
        "language": "PYTHON_312",
        "codeId": "code-1",
        "codeFilename": "main.py",
        "timeLimitMs": 1000,
        "memoryLimitMb": 128,
        "testCasesId": "tc-1",
        "checkerType": "TOKENS",
        "floatTolerance": None,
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


@pytest.mark.parametrize("field", ["checkerType", "floatTolerance"])
def test_requires_the_checker_fields(field):
    body = make_body()
    del body[field]
    with pytest.raises(ValidationError):
        SubmissionMessage(**body)

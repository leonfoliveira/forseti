from test.unit import builders

import pytest
from pydantic import ValidationError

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

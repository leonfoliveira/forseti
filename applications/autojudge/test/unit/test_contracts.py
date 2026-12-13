"""Contract tests of the SQS messages exchanged with core (see contracts/sqs)."""

import json
import uuid
from pathlib import Path
from unittest.mock import MagicMock

import pytest
from jsonschema import Draft202012Validator

from autojudge.adapter.docker.language_config import LANGUAGE_CONFIGS
from autojudge.adapter.sqs.sqs_submission_judged_queue_producer import (
    SQSSubmissionJudgedQueueProducer,
)
from autojudge.domain.answer import Answer
from autojudge.domain.checker import CheckerType
from autojudge.domain.judge_result import JudgeResult
from autojudge.domain.language import Language
from autojudge.worker.submission_message import SubmissionMessage

CONTRACTS_DIR = next(
    parent / "contracts" / "sqs"
    for parent in Path(__file__).resolve().parents
    if (parent / "contracts" / "sqs").is_dir()
)


def load_schema(name):
    schema = json.loads((CONTRACTS_DIR / name).read_text())
    Draft202012Validator.check_schema(schema)
    return schema


def validator(schema):
    return Draft202012Validator(
        schema, format_checker=Draft202012Validator.FORMAT_CHECKER
    )


SUBMISSION = load_schema("submission.schema.json")
SUBMISSION_JUDGED = load_schema("submission-judged.schema.json")

ANSWERS = list(Answer)


@pytest.mark.parametrize("schema", [SUBMISSION, SUBMISSION_JUDGED])
def test_schema_examples_are_valid(schema):
    for example in schema["examples"]:
        validator(schema).validate(example)


@pytest.mark.parametrize("example", SUBMISSION["examples"])
def test_consumes_submission_examples(example):
    submission = SubmissionMessage(**example).to_domain()

    assert submission.submission_id == example["submissionId"]
    assert submission.judging_id == example["judgingId"]
    assert submission.language in LANGUAGE_CONFIGS


def test_supports_every_checker_type():
    assert set(CheckerType) == set(SUBMISSION["properties"]["checkerType"]["enum"])


@pytest.mark.parametrize(
    "checker_type,float_tolerance",
    [("FLOAT", None), ("FLOAT", 0), ("TOKENS", 1e-6)],
)
def test_rejects_invalid_checkers(checker_type, float_tolerance):
    message = {
        **SUBMISSION["examples"][0],
        "checkerType": checker_type,
        "floatTolerance": float_tolerance,
    }
    assert not validator(SUBMISSION).is_valid(message)


@pytest.mark.parametrize(
    "overrides",
    [
        {"checkerType": "CUSTOM"},
        {"checkerType": "CUSTOM", "checkerId": None},
        {"checkerType": "CUSTOM", "checkerFilename": None},
        {"checkerType": "CUSTOM", "checkerLanguage": None},
        {"checkerType": "TOKENS", "checkerId": str(uuid.uuid4())},
        {"checkerType": "FLOAT", "floatTolerance": 1e-6, "checkerLanguage": "CPP_17"},
    ],
)
def test_rejects_invalid_custom_checkers(overrides):
    custom_example = next(
        example
        for example in SUBMISSION["examples"]
        if example["checkerType"] == "CUSTOM"
    )
    nulls = {"checkerId": None, "checkerFilename": None, "checkerLanguage": None}
    base = (
        custom_example
        if overrides["checkerType"] == "CUSTOM"
        else {
            **custom_example,
            **nulls,
        }
    )
    message = {**base, **overrides}
    if overrides["checkerType"] == "CUSTOM" and len(overrides) == 1:
        message = {**message, "floatTolerance": 1e-6}
    assert not validator(SUBMISSION).is_valid(message)


def test_supports_every_checker_language():
    languages = set(SUBMISSION["properties"]["checkerLanguage"]["enum"]) - {None}
    assert set(Language) == languages


def test_supports_every_submission_language():
    languages = set(SUBMISSION["properties"]["language"]["enum"])
    assert set(Language) == languages
    assert set(LANGUAGE_CONFIGS) == languages


def test_answers_match_judged_contract():
    assert set(ANSWERS) == set(SUBMISSION_JUDGED["properties"]["answer"]["enum"])


@pytest.mark.parametrize("answer", ANSWERS)
@pytest.mark.parametrize("with_output", [True, False])
def test_publishes_messages_valid_against_judged_contract(answer, with_output):
    submission = SubmissionMessage(**SUBMISSION["examples"][0]).to_domain()
    result = JudgeResult(
        answer=answer,
        total_test_cases=3,
        approved_test_cases=1,
        max_cpu_time_ms=10 if with_output else None,
        max_clock_time_ms=12 if with_output else None,
        max_peak_memory_kb=2048 if with_output else None,
        output_id=str(uuid.uuid4()) if with_output else None,
    )

    sqs = MagicMock()
    SQSSubmissionJudgedQueueProducer(sqs, "judged-queue").publish(
        submission.submission_id, submission.judging_id, result
    )

    body = json.loads(sqs.send_message.call_args.kwargs["MessageBody"])
    validator(SUBMISSION_JUDGED).validate(body)
    # Core ignores results whose attempt is not the submission's current one
    assert body["judgingId"] == SUBMISSION["examples"][0]["judgingId"]

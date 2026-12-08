"""Contract tests of the SQS messages exchanged with core (see contracts/sqs)."""

import json
import uuid
from pathlib import Path
from unittest.mock import patch

import pytest
from jsonschema import Draft202012Validator

from autojudge.judge import Judge, JudgeResult
from autojudge.sandbox.language_config import LANGUAGE_CONFIGS
from autojudge.schema.submission_schema import SubmissionSchema

# Searched upwards so the tests also run from copies of the tree (e.g. mutmut's mutants/)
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

ANSWERS = [
    value
    for name, value in vars(JudgeResult.Answer).items()
    if not name.startswith("_")
]


@pytest.mark.parametrize("schema", [SUBMISSION, SUBMISSION_JUDGED])
def test_schema_examples_are_valid(schema):
    for example in schema["examples"]:
        validator(schema).validate(example)


@pytest.mark.parametrize("example", SUBMISSION["examples"])
def test_consumes_submission_examples(example):
    submission = SubmissionSchema(**example)

    assert submission.submission_id == example["submissionId"]
    assert submission.language in LANGUAGE_CONFIGS


def test_supports_every_submission_language():
    assert set(LANGUAGE_CONFIGS) == set(SUBMISSION["properties"]["language"]["enum"])


def test_answers_match_judged_contract():
    assert set(ANSWERS) == set(SUBMISSION_JUDGED["properties"]["answer"]["enum"])


@pytest.mark.parametrize("answer", ANSWERS)
@pytest.mark.parametrize("with_details", [True, False])
def test_publishes_messages_valid_against_judged_contract(answer, with_details):
    submission = SubmissionSchema(**SUBMISSION["examples"][0])
    result = JudgeResult.Final(
        answer=answer,
        total_test_cases=3,
        approved_test_cases=1,
        max_cpu_time_ms=10 if with_details else None,
        max_clock_time_ms=12 if with_details else None,
        max_peak_memory_kb=2048 if with_details else None,
        details_id=str(uuid.uuid4()) if with_details else None,
    )

    with patch("autojudge.judge.sqs_client") as sqs:
        Judge()._publish(submission, result)

    body = json.loads(sqs.send_message.call_args.kwargs["MessageBody"])
    validator(SUBMISSION_JUDGED).validate(body)

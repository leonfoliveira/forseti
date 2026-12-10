import json
import time
from test.unit import builders
from unittest.mock import MagicMock, patch

import pytest

from autojudge.port.input.usecase.judge_submission_use_case import (
    JudgeSubmissionUseCase,
)
from autojudge.port.output.protection.task_protection import TaskProtection
from autojudge.worker.submission_worker import SubmissionWorker

WORKER_MODULE = "autojudge.worker.submission_worker"

BODY = {
    "submissionId": "sub-1",
    "language": "PYTHON_312",
    "codeId": "c",
    "codeFilename": "main.py",
    "timeLimitMs": 1000,
    "memoryLimitMb": 128,
    "testCasesId": "t",
    "checkerType": "TOKENS",
    "floatTolerance": None,
    "checkerId": None,
    "checkerFilename": None,
    "checkerLanguage": None,
}


@pytest.fixture
def sqs():
    return MagicMock()


@pytest.fixture
def use_case():
    return MagicMock(spec=JudgeSubmissionUseCase)


@pytest.fixture
def protection():
    return MagicMock(spec=TaskProtection)


@pytest.fixture
def worker(sqs, use_case, protection):
    return SubmissionWorker(sqs, "test-submission-queue", use_case, protection)


def test_receive_messages_judges_and_deletes(worker, sqs, use_case):
    sqs.receive_message.return_value = {
        "Messages": [{"Body": json.dumps(BODY), "ReceiptHandle": "rh"}]
    }

    worker._receive_messages()

    use_case.execute.assert_called_once_with(
        builders.submission(code_id="c", test_cases_id="t")
    )
    sqs.delete_message.assert_called_once_with(
        QueueUrl="test-submission-queue", ReceiptHandle="rh"
    )
    assert sqs.receive_message.call_args.kwargs["VisibilityTimeout"] == 300


def test_receive_messages_without_messages(worker, sqs, use_case):
    sqs.receive_message.return_value = {}

    worker._receive_messages()

    use_case.execute.assert_not_called()
    sqs.delete_message.assert_not_called()


def test_failed_judge_does_not_delete_message(worker, sqs, use_case):
    use_case.execute.side_effect = RuntimeError("boom")
    sqs.receive_message.return_value = {
        "Messages": [{"Body": json.dumps(BODY), "ReceiptHandle": "rh"}]
    }

    worker._receive_messages()

    sqs.delete_message.assert_not_called()


def test_start_loops_until_stopped(worker):
    calls = []

    def receive():
        calls.append(1)
        worker.stop()

    worker._receive_messages = receive

    worker.start()

    assert calls == [1]
    assert worker.is_active is False


def test_receive_messages_records_queue_duration_and_warns_on_redelivery(
    worker, sqs, caplog
):
    sqs.receive_message.return_value = {
        "Messages": [
            {
                "MessageId": "m-1",
                "Body": json.dumps(BODY),
                "ReceiptHandle": "rh",
                "Attributes": {
                    "SentTimestamp": str(int((time.time() - 5) * 1000)),
                    "ApproximateReceiveCount": "2",
                },
            }
        ]
    }

    with patch(f"{WORKER_MODULE}.submissions_queue_duration") as queue_duration:
        worker._receive_messages()

    assert 5 <= queue_duration.record.call_args.args[0] < 10
    assert "redelivered (receive count 2)" in caplog.text


def test_failed_message_records_failure_metric(worker, sqs):
    sqs.receive_message.return_value = {
        "Messages": [{"Body": "not json", "ReceiptHandle": "rh"}]
    }

    with patch(f"{WORKER_MODULE}.messages_failed") as failed:
        worker._receive_messages()

    failed.add.assert_called_once_with(1, {"error_type": "JSONDecodeError"})


def test_receive_messages_receives_one_message_at_a_time(worker, sqs):
    sqs.receive_message.return_value = {}

    worker._receive_messages()

    assert sqs.receive_message.call_args.kwargs["MaxNumberOfMessages"] == 1


def test_invalid_message_is_not_judged_nor_deleted(worker, sqs, use_case):
    sqs.receive_message.return_value = {
        "Messages": [
            {"Body": json.dumps({**BODY, "language": "COBOL"}), "ReceiptHandle": "rh"}
        ]
    }

    worker._receive_messages()

    use_case.execute.assert_not_called()
    sqs.delete_message.assert_not_called()


def test_receive_messages_protects_task_while_judging(
    worker, sqs, use_case, protection
):
    events = []
    protection.protect.return_value.__enter__.side_effect = lambda: events.append(
        "protected"
    )
    protection.protect.return_value.__exit__.side_effect = lambda *args: events.append(
        "unprotected"
    )
    use_case.execute.side_effect = lambda submission: events.append("judged")
    sqs.receive_message.return_value = {
        "Messages": [{"Body": json.dumps(BODY), "ReceiptHandle": "rh"}]
    }

    worker._receive_messages()

    assert events == ["protected", "judged", "unprotected"]


def test_receive_messages_without_messages_does_not_protect_task(
    worker, sqs, protection
):
    sqs.receive_message.return_value = {}

    worker._receive_messages()

    protection.protect.assert_not_called()

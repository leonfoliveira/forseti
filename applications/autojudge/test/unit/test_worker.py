import json
import time
from unittest.mock import MagicMock, patch

import pytest

from autojudge.worker import Worker

BODY = {
    "submissionId": "sub-1",
    "language": "PYTHON_312",
    "codeId": "c",
    "codeFilename": "main.py",
    "timeLimitMs": 1000,
    "memoryLimitMb": 128,
    "testCasesId": "t",
}


@pytest.fixture
def sqs():
    with patch("autojudge.worker.sqs_client") as client:
        yield client


@pytest.fixture
def worker():
    with patch("autojudge.worker.Judge"):
        yield Worker()


def test_receive_messages_judges_and_deletes(worker, sqs):
    sqs.receive_message.return_value = {
        "Messages": [{"Body": json.dumps(BODY), "ReceiptHandle": "rh"}]
    }

    worker._receive_messages()

    submission = worker.judge.judge.call_args.args[0]
    assert submission.submission_id == "sub-1"
    sqs.delete_message.assert_called_once_with(
        QueueUrl="test-submission-queue", ReceiptHandle="rh"
    )


def test_receive_messages_without_messages(worker, sqs):
    sqs.receive_message.return_value = {}

    worker._receive_messages()

    worker.judge.judge.assert_not_called()
    sqs.delete_message.assert_not_called()


def test_failed_judge_does_not_delete_message(worker, sqs):
    worker.judge.judge.side_effect = RuntimeError("boom")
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

    with patch("autojudge.worker.submissions_queue_duration") as queue_duration:
        worker._receive_messages()

    assert 5 <= queue_duration.record.call_args.args[0] < 10
    assert "redelivered (receive count 2)" in caplog.text


def test_failed_message_records_failure_metric(worker, sqs):
    sqs.receive_message.return_value = {
        "Messages": [{"Body": "not json", "ReceiptHandle": "rh"}]
    }

    with patch("autojudge.worker.messages_failed") as failed:
        worker._receive_messages()

    failed.add.assert_called_once_with(1, {"error_type": "JSONDecodeError"})


def test_receive_messages_receives_one_message_at_a_time(worker, sqs):
    sqs.receive_message.return_value = {}

    worker._receive_messages()

    assert sqs.receive_message.call_args.kwargs["MaxNumberOfMessages"] == 1


def test_receive_messages_protects_task_while_judging(worker, sqs):
    events = []
    protection = MagicMock()
    protection.protect.return_value.__enter__.side_effect = lambda: events.append(
        "protected"
    )
    protection.protect.return_value.__exit__.side_effect = lambda *args: events.append(
        "unprotected"
    )
    worker.judge.judge.side_effect = lambda submission: events.append("judged")
    sqs.receive_message.return_value = {
        "Messages": [{"Body": json.dumps(BODY), "ReceiptHandle": "rh"}]
    }

    with patch("autojudge.worker.task_protection", protection):
        worker._receive_messages()

    assert events == ["protected", "judged", "unprotected"]


def test_receive_messages_without_messages_does_not_protect_task(worker, sqs):
    sqs.receive_message.return_value = {}

    with patch("autojudge.worker.task_protection") as protection:
        worker._receive_messages()

    protection.protect.assert_not_called()

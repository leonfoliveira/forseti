import json
from test.unit.builders import judge_result
from unittest.mock import MagicMock, patch

import pytest

from autojudge.adapter.sqs.sqs_queue_health_indicator import (
    SQSQueueHealthIndicator,
)
from autojudge.adapter.sqs.sqs_submission_judged_queue_producer import (
    SQSSubmissionJudgedQueueProducer,
)
from autojudge.domain.answer import Answer


def test_publish_sends_the_judged_message():
    sqs = MagicMock()

    SQSSubmissionJudgedQueueProducer(sqs, "judged-queue").publish(
        "sub-1", "judging-1", judge_result(answer=Answer.WRONG_ANSWER, output_id="d-1")
    )

    sent = sqs.send_message.call_args.kwargs
    assert sent["QueueUrl"] == "judged-queue"
    assert json.loads(sent["MessageBody"]) == {
        "submissionId": "sub-1",
        "judgingId": "judging-1",
        "answer": "WRONG_ANSWER",
        "totalTestCases": 1,
        "approvedTestCases": 1,
        "maxCpuTimeMs": 1,
        "maxClockTimeMs": 1,
        "maxPeakMemoryKb": 1,
        "outputId": "d-1",
    }


def test_publish_propagates_trace_context():
    sqs = MagicMock()
    traceparent = "00-11111111111111111111111111111111-2222222222222222-01"

    with patch(
        "autojudge.adapter.sqs.sqs_trace_context.propagate.inject",
        side_effect=lambda carrier: carrier.update(traceparent=traceparent),
    ):
        SQSSubmissionJudgedQueueProducer(sqs, "judged-queue").publish(
            "sub-1", "judging-1", judge_result()
        )

    assert sqs.send_message.call_args.kwargs["MessageAttributes"] == {
        "traceparent": {"DataType": "String", "StringValue": traceparent}
    }


@pytest.mark.parametrize(
    "queue",
    [
        "submission-queue",
        "https://sqs.us-east-1.amazonaws.com/123456789012/submission-queue",
    ],
)
def test_health_indicator_checks_the_queue_by_name(queue):
    sqs = MagicMock()

    SQSQueueHealthIndicator(sqs, queue).check()

    sqs.get_queue_url.assert_called_once_with(QueueName="submission-queue")

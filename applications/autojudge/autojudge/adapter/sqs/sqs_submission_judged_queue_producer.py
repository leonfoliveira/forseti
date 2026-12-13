import json

from mypy_boto3_sqs import SQSClient

from autojudge.adapter.sqs import sqs_trace_context
from autojudge.domain.judge_result import JudgeResult
from autojudge.port.output.queue.submission_judged_queue_producer import (
    SubmissionJudgedQueueProducer,
)


class SQSSubmissionJudgedQueueProducer(SubmissionJudgedQueueProducer):
    """Publishes the submission-judged message (contracts/sqs)."""

    def __init__(self, sqs_client: SQSClient, queue_url: str):
        self.sqs_client = sqs_client
        self.queue_url = queue_url

    def publish(self, submission_id: str, judging_id: str, result: JudgeResult) -> None:
        self.sqs_client.send_message(
            QueueUrl=self.queue_url,
            MessageBody=json.dumps(
                {
                    "submissionId": submission_id,
                    "judgingId": judging_id,
                    "answer": result.answer,
                    "totalTestCases": result.total_test_cases,
                    "approvedTestCases": result.approved_test_cases,
                    "maxCpuTimeMs": result.max_cpu_time_ms,
                    "maxClockTimeMs": result.max_clock_time_ms,
                    "maxPeakMemoryKb": result.max_peak_memory_kb,
                    "outputId": result.output_id,
                }
            ),
            MessageAttributes=sqs_trace_context.inject(),
        )

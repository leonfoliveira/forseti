import json
import logging
import time

from mypy_boto3_sqs import SQSClient
from opentelemetry import context, trace

from autojudge.adapter.sqs import sqs_trace_context
from autojudge.port.input.usecase.judge_submission_use_case import (
    JudgeSubmissionUseCase,
)
from autojudge.port.output.protection.task_protection import TaskProtection
from autojudge.util.metrics import messages_failed, submissions_queue_duration
from autojudge.worker.submission_message import SubmissionMessage

logger = logging.getLogger(__name__)
tracer = trace.get_tracer("forseti.autojudge")


class SubmissionWorker:
    """Consumes the submission queue, judging one message at a time.

    A message is deleted only after it is handled, so failed ones return to the
    queue.
    """

    VISIBILITY_TIMEOUT_SECONDS = 300
    """How long a received message stays hidden while it is judged; the same as
    the submission queue's visibility timeout in production."""

    def __init__(
        self,
        sqs_client: SQSClient,
        queue_url: str,
        judge_submission_use_case: JudgeSubmissionUseCase,
        task_protection: TaskProtection,
    ):
        self.is_active = True
        self.sqs_client = sqs_client
        self.queue_url = queue_url
        self.judge_submission_use_case = judge_submission_use_case
        self.task_protection = task_protection

    def start(self):
        logger.info("Worker started")
        while self.is_active:
            self._receive_messages()
        logger.info("Worker stopped")

    def stop(self):
        self.is_active = False
        logger.info("Graceously stopping worker...")

    def _receive_messages(self):
        logger.debug("Receiving messages from SQS")
        response = self.sqs_client.receive_message(
            QueueUrl=self.queue_url,
            MaxNumberOfMessages=1,
            WaitTimeSeconds=20,
            VisibilityTimeout=self.VISIBILITY_TIMEOUT_SECONDS,
            AttributeNames=["SentTimestamp", "ApproximateReceiveCount"],
        )
        messages = response.get("Messages", [])

        if messages:
            logger.info(f"Received {len(messages)} messages from SQS")
        else:
            logger.debug("Received 0 messages from SQS")
            return

        with self.task_protection.protect():
            for message in messages:
                self._process_message(message)

    def _process_message(self, message):
        self._record_queue_metrics(message)
        token = context.attach(sqs_trace_context.extract(message))
        with tracer.start_as_current_span("process_message") as span:
            span.set_attribute("messaging.system", "aws_sqs")
            span.set_attribute("messaging.operation.type", "process")
            if message.get("MessageId"):
                span.set_attribute("messaging.message.id", message["MessageId"])
            try:
                body = json.loads(message["Body"])
                logger.info(f"Handling body: {body}")
                self._handle_body(body)
                self._delete_message(message["ReceiptHandle"])
            except Exception as e:
                logger.exception(
                    f"Failed to process message {message.get('MessageId')}: {e}"
                )
                messages_failed.add(1, {"error_type": type(e).__name__})
                span.record_exception(e)
                span.set_status(trace.Status(trace.StatusCode.ERROR, str(e)))
            finally:
                context.detach(token)

    def _record_queue_metrics(self, message):
        """Record how long the message waited and warn about redeliveries."""

        attributes = message.get("Attributes", {})
        sent_timestamp = attributes.get("SentTimestamp")
        if sent_timestamp:
            waited_s = max(time.time() - int(sent_timestamp) / 1000, 0)
            submissions_queue_duration.record(waited_s)

        receive_count = int(attributes.get("ApproximateReceiveCount", 1))
        if receive_count > 1:
            logger.warning(
                f"Message {message.get('MessageId')} redelivered "
                f"(receive count {receive_count})"
            )

    def _handle_body(self, body):
        submission = SubmissionMessage(**body).to_domain()
        self.judge_submission_use_case.execute(submission)

    def _delete_message(self, receipt_handle):
        self.sqs_client.delete_message(
            QueueUrl=self.queue_url, ReceiptHandle=receipt_handle
        )

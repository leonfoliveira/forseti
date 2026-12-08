import json
import logging
import time

from opentelemetry import context, propagate, trace

from autojudge.config.aws_config import sqs_client
from autojudge.config.env import env
from autojudge.judge import Judge
from autojudge.observability.metrics import (
    messages_failed,
    submissions_queue_duration,
)
from autojudge.schema.submission_schema import SubmissionSchema
from autojudge.task_protection import task_protection

logger = logging.getLogger(__name__)
tracer = trace.get_tracer(__name__)


class Worker:
    def __init__(self):
        self.is_active = True
        self.judge = Judge()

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
        response = sqs_client.receive_message(
            QueueUrl=env.aws.sqs.submission_queue,
            MaxNumberOfMessages=1,
            WaitTimeSeconds=20,
            VisibilityTimeout=60,
            AttributeNames=["SentTimestamp", "ApproximateReceiveCount"],
        )
        messages = response.get("Messages", [])

        if messages:
            logger.info(f"Received {len(messages)} messages from SQS")
        else:
            logger.debug("Received 0 messages from SQS")
            return

        with task_protection.protect():
            for message in messages:
                self._process_message(message)

    def _process_message(self, message):
        self._record_queue_metrics(message)
        message_context = propagate.extract(
            {
                key: attribute["StringValue"]
                for key, attribute in message.get("MessageAttributes", {}).items()
            }
        )
        token = context.attach(message_context)
        with trace.get_tracer("forseti.autojudge").start_as_current_span(
            "process_message"
        ) as span:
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
        submission = SubmissionSchema(**body)
        self.judge.judge(submission)

    def _delete_message(self, receipt_handle):
        sqs_client.delete_message(
            QueueUrl=env.aws.sqs.submission_queue, ReceiptHandle=receipt_handle
        )

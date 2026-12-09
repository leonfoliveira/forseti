from mypy_boto3_sqs import SQSClient

from autojudge.port.output.health.health_indicator import HealthIndicator


class SQSQueueHealthIndicator(HealthIndicator):
    def __init__(self, sqs_client: SQSClient, queue: str):
        """Check the queue, given by its name or URL."""

        self.sqs_client = sqs_client
        self.queue_name = queue.rsplit("/", 1)[-1]

    def check(self) -> None:
        self.sqs_client.get_queue_url(QueueName=self.queue_name)

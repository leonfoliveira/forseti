"""The composition root: the only module that instantiates adapters.

Clients, adapters and services are created on first access, so each Gunicorn
worker process creates its own after the fork. The task protection is the
exception: gunicorn.conf.py creates it in the master, before forking, so every
worker process shares its count of submissions being judged.
"""

from functools import cached_property

from docker import DockerClient
from mypy_boto3_s3 import S3Client
from mypy_boto3_sqs import SQSClient

from autojudge.application.service.check_health_service import CheckHealthService
from autojudge.application.service.judge_submission_service import (
    JudgeSubmissionService,
)
from autojudge.config.env import env
from autojudge.infrastructure.aws.aws_client import create_s3_client, create_sqs_client
from autojudge.infrastructure.docker.docker_client import create_docker_client
from autojudge.infrastructure.docker.docker_sandbox_factory import (
    DockerSandboxFactory,
)
from autojudge.infrastructure.ecs.ecs_task_protection import ECSTaskProtection
from autojudge.infrastructure.s3.s3_attachment_bucket import S3AttachmentBucket
from autojudge.infrastructure.s3.s3_bucket_health_indicator import (
    S3BucketHealthIndicator,
)
from autojudge.infrastructure.sqs.sqs_queue_health_indicator import (
    SQSQueueHealthIndicator,
)
from autojudge.infrastructure.sqs.sqs_submission_judged_queue_producer import (
    SQSSubmissionJudgedQueueProducer,
)
from autojudge.port.input.usecase.check_health_use_case import CheckHealthUseCase
from autojudge.port.input.usecase.judge_submission_use_case import (
    JudgeSubmissionUseCase,
)
from autojudge.port.output.bucket.attachment_bucket import AttachmentBucket
from autojudge.port.output.protection.task_protection import TaskProtection
from autojudge.port.output.queue.submission_judged_queue_producer import (
    SubmissionJudgedQueueProducer,
)
from autojudge.port.output.sandbox.sandbox_factory import SandboxFactory
from autojudge.worker.submission_worker import SubmissionWorker


class Composition:
    # Clients

    @cached_property
    def s3_client(self) -> S3Client:
        return create_s3_client(env.aws)

    @cached_property
    def sqs_client(self) -> SQSClient:
        return create_sqs_client(env.aws)

    @cached_property
    def docker_client(self) -> DockerClient:
        return create_docker_client()

    # Adapters

    @cached_property
    def attachment_bucket(self) -> AttachmentBucket:
        return S3AttachmentBucket(self.s3_client, env.aws.s3.bucket)

    @cached_property
    def submission_judged_queue_producer(self) -> SubmissionJudgedQueueProducer:
        return SQSSubmissionJudgedQueueProducer(
            self.sqs_client, env.aws.sqs.submission_judged_queue
        )

    @cached_property
    def sandbox_factory(self) -> SandboxFactory:
        return DockerSandboxFactory(self.docker_client, env.version)

    @cached_property
    def task_protection(self) -> TaskProtection:
        return ECSTaskProtection(env.ecs_agent_uri)

    # Services

    @cached_property
    def judge_submission_use_case(self) -> JudgeSubmissionUseCase:
        return JudgeSubmissionService(
            self.attachment_bucket,
            self.sandbox_factory,
            self.submission_judged_queue_producer,
        )

    @cached_property
    def check_health_use_case(self) -> CheckHealthUseCase:
        return CheckHealthService(
            [
                S3BucketHealthIndicator(self.s3_client, env.aws.s3.bucket),
                SQSQueueHealthIndicator(self.sqs_client, env.aws.sqs.submission_queue),
            ]
        )

    # Driving adapters

    def create_submission_worker(self) -> SubmissionWorker:
        return SubmissionWorker(
            self.sqs_client,
            env.aws.sqs.submission_queue,
            self.judge_submission_use_case,
            self.task_protection,
        )


composition = Composition()

from unittest.mock import patch

from autojudge.application.service.check_health_service import CheckHealthService
from autojudge.application.service.judge_submission_service import (
    JudgeSubmissionService,
)
from autojudge.config.composition import Composition
from autojudge.infrastructure.docker.docker_sandbox_factory import (
    DockerSandboxFactory,
)
from autojudge.infrastructure.ecs.ecs_task_protection import ECSTaskProtection
from autojudge.infrastructure.s3.s3_attachment_bucket import S3AttachmentBucket
from autojudge.infrastructure.sqs.sqs_submission_judged_queue_producer import (
    SQSSubmissionJudgedQueueProducer,
)
from autojudge.worker.submission_worker import SubmissionWorker

COMPOSITION_MODULE = "autojudge.config.composition"


def test_wires_the_judge_submission_use_case():
    with patch(f"{COMPOSITION_MODULE}.create_docker_client") as create_docker_client:
        composition = Composition()
        service = composition.judge_submission_use_case

    assert isinstance(service, JudgeSubmissionService)
    assert isinstance(service.attachment_bucket, S3AttachmentBucket)
    assert service.attachment_bucket.bucket == "test-bucket"
    assert isinstance(service.sandbox_factory, DockerSandboxFactory)
    assert service.sandbox_factory.docker_client is create_docker_client.return_value
    assert service.sandbox_factory.version == "latest"
    producer = service.submission_judged_queue_producer
    assert isinstance(producer, SQSSubmissionJudgedQueueProducer)
    assert producer.queue_url == "test-submission-judged-queue"
    assert composition.judge_submission_use_case is service


def test_wires_the_check_health_use_case():
    service = Composition().check_health_use_case

    assert isinstance(service, CheckHealthService)
    assert len(service.health_indicators) == 2


def test_creates_workers_sharing_the_task_protection():
    composition = Composition()
    with patch.object(
        Composition, "judge_submission_use_case", "use-case", create=False
    ):
        first = composition.create_submission_worker()
        second = composition.create_submission_worker()

    assert isinstance(first, SubmissionWorker)
    assert first is not second
    assert first.queue_url == "test-submission-queue"
    assert first.judge_submission_use_case == "use-case"
    assert isinstance(first.task_protection, ECSTaskProtection)
    assert first.task_protection is second.task_protection
    assert first.task_protection.agent_uri is None

import os

import boto3
import docker
import pytest
from docker.errors import DockerException, ImageNotFound
from floci.aws import FlociContainer

from autojudge.config.composition import Composition
from autojudge.domain.language import Language
from autojudge.infrastructure.docker.language_config import LANGUAGE_CONFIGS

BUCKET = "test-bucket"
SUBMISSION_QUEUE = "test-submission-queue"
JUDGED_QUEUE = "test-submission-judged-queue"


@pytest.fixture(scope="session")
def floci():
    with FlociContainer() as container:
        yield container


@pytest.fixture(scope="session")
def aws_clients(floci):
    kwargs = dict(
        aws_access_key_id=floci.get_access_key(),
        aws_secret_access_key=floci.get_secret_key(),
        region_name=floci.get_region(),
        endpoint_url=floci.get_endpoint(),
    )
    s3 = boto3.client("s3", **kwargs)
    sqs = boto3.client("sqs", **kwargs)
    s3.create_bucket(Bucket=BUCKET)
    sqs.create_queue(QueueName=SUBMISSION_QUEUE)
    sqs.create_queue(QueueName=JUDGED_QUEUE)
    return s3, sqs


@pytest.fixture
def s3(aws_clients):
    return aws_clients[0]


@pytest.fixture
def sqs(aws_clients):
    return aws_clients[1]


@pytest.fixture
def composition(s3, sqs):
    """The application's composition, with its AWS clients pointing to Floci."""
    composition = Composition()
    composition.s3_client = s3
    composition.sqs_client = sqs
    return composition


def ensure_sandbox_image(language):
    """Skip when the language's sandbox image is absent.

    With REQUIRE_SANDBOX_IMAGES set (as in CI), fail instead, so missing images
    can never silently turn the judge and sandbox tests into skips.
    """
    image = f"{LANGUAGE_CONFIGS[language].image}:latest"
    try:
        docker.from_env().images.get(image)
    except (ImageNotFound, DockerException) as e:
        message = f"Sandbox image {image} not available (see sandboxes/build.sh): {e}"
        if os.environ.get("REQUIRE_SANDBOX_IMAGES"):
            pytest.fail(message)
        pytest.skip(message)


@pytest.fixture(scope="session")
def python_sandbox_image():
    ensure_sandbox_image(Language.PYTHON_312)


@pytest.fixture
def require_sandbox_image():
    return ensure_sandbox_image

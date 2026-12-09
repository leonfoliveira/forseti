from unittest.mock import patch

import pytest

from autojudge.config.env import AWSConfig, AWSCredentials
from autojudge.infrastructure.aws.aws_client import create_s3_client, create_sqs_client


def config(endpoint_url=None, access_key=None, secret_key=None):
    return AWSConfig.model_construct(
        region="us-east-1",
        endpoint_url=endpoint_url,
        credentials=AWSCredentials.model_construct(
            access_key=access_key, secret_key=secret_key
        ),
    )


def options(endpoint_url=None, access_key=None, secret_key=None):
    return dict(
        region_name="us-east-1",
        endpoint_url=endpoint_url,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
    )


@pytest.mark.parametrize(
    "create,service", [(create_s3_client, "s3"), (create_sqs_client, "sqs")]
)
def test_uses_default_endpoint_and_credentials(create, service):
    with patch("autojudge.infrastructure.aws.aws_client.boto3.client") as client:
        create(config(access_key="ignored", secret_key="ignored"))

    client.assert_called_once_with(service, **options())


@pytest.mark.parametrize(
    "create,service", [(create_s3_client, "s3"), (create_sqs_client, "sqs")]
)
def test_uses_endpoint_with_its_credentials(create, service):
    with patch("autojudge.infrastructure.aws.aws_client.boto3.client") as client:
        create(config("http://floci", "key", "secret"))

    client.assert_called_once_with(service, **options("http://floci", "key", "secret"))


def test_uses_endpoint_without_partial_credentials():
    with patch("autojudge.infrastructure.aws.aws_client.boto3.client") as client:
        create_sqs_client(config("http://floci", access_key="key"))

    client.assert_called_once_with("sqs", **options("http://floci"))

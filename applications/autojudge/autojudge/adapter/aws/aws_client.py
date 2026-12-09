from typing import Optional, cast

import boto3
from mypy_boto3_s3 import S3Client
from mypy_boto3_sqs import SQSClient

from autojudge.config.env import AWSConfig


def _credentials(config: AWSConfig) -> tuple[Optional[str], Optional[str]]:
    """Return the explicit credentials, used only with a custom endpoint.

    Without them, boto3 resolves credentials through its default chain.
    """

    credentials = config.credentials
    if config.endpoint_url and credentials.access_key and credentials.secret_key:
        return credentials.access_key, credentials.secret_key
    return None, None


def create_s3_client(config: AWSConfig) -> S3Client:
    access_key, secret_key = _credentials(config)
    client = boto3.client(
        "s3",
        region_name=config.region,
        endpoint_url=config.endpoint_url,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
    )
    return cast(S3Client, client)


def create_sqs_client(config: AWSConfig) -> SQSClient:
    access_key, secret_key = _credentials(config)
    client = boto3.client(
        "sqs",
        region_name=config.region,
        endpoint_url=config.endpoint_url,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
    )
    return cast(SQSClient, client)

from mypy_boto3_s3 import S3Client

from autojudge.port.output.health.health_indicator import HealthIndicator


class S3BucketHealthIndicator(HealthIndicator):
    def __init__(self, s3_client: S3Client, bucket: str):
        self.s3_client = s3_client
        self.bucket = bucket

    def check(self) -> None:
        self.s3_client.head_bucket(Bucket=self.bucket)

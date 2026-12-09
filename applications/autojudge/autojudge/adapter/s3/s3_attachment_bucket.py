import io

from mypy_boto3_s3 import S3Client

from autojudge.port.output.bucket.attachment_bucket import AttachmentBucket


class S3AttachmentBucket(AttachmentBucket):
    """Attachments stored by core as `attachments/<id>` in its bucket."""

    KEY_PREFIX = "attachments/"

    def __init__(self, s3_client: S3Client, bucket: str):
        self.s3_client = s3_client
        self.bucket = bucket

    def download(self, attachment_id: str) -> bytes:
        response = self.s3_client.get_object(
            Bucket=self.bucket, Key=f"{self.KEY_PREFIX}{attachment_id}"
        )
        return response["Body"].read()

    def upload(self, attachment_id: str, content: bytes) -> None:
        self.s3_client.upload_fileobj(
            Fileobj=io.BytesIO(content),
            Bucket=self.bucket,
            Key=f"{self.KEY_PREFIX}{attachment_id}",
        )

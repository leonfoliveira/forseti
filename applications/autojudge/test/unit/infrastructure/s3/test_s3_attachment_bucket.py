import io
from unittest.mock import MagicMock

from autojudge.infrastructure.s3.s3_attachment_bucket import S3AttachmentBucket
from autojudge.infrastructure.s3.s3_bucket_health_indicator import (
    S3BucketHealthIndicator,
)


def test_download_reads_the_attachment_object():
    s3 = MagicMock()
    s3.get_object.return_value = {"Body": io.BytesIO(b"content")}

    content = S3AttachmentBucket(s3, "bucket").download("id-1")

    assert content == b"content"
    s3.get_object.assert_called_once_with(Bucket="bucket", Key="attachments/id-1")


def test_upload_writes_the_attachment_object():
    s3 = MagicMock()
    uploaded = {}
    s3.upload_fileobj.side_effect = lambda Fileobj, Bucket, Key: uploaded.update(
        content=Fileobj.read(), bucket=Bucket, key=Key
    )

    S3AttachmentBucket(s3, "bucket").upload("id-1", b"content")

    assert uploaded == {
        "content": b"content",
        "bucket": "bucket",
        "key": "attachments/id-1",
    }


def test_health_indicator_checks_the_bucket():
    s3 = MagicMock()

    S3BucketHealthIndicator(s3, "bucket").check()

    s3.head_bucket.assert_called_once_with(Bucket="bucket")

package com.forsetijudge.core.infrastructure.s3

import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.testcontainer.TestContainerFloci
import org.junit.jupiter.api.Assertions.assertArrayEquals
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.SpringBootTest
import org.testcontainers.junit.jupiter.Testcontainers
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse

@Testcontainers
@SpringBootTest
class AttachmentS3BucketTest : TestContainerFloci() {
    private val bucketName = "test-core-bucket"
    private val bucket = AttachmentS3Bucket(s3Presigner, s3Client, bucketName, floci.endpoint, "", 600, 600)
    private val http = HttpClient.newHttpClient()

    @BeforeEach
    fun createBucket() {
        if (s3Client.listBuckets().buckets().none { it.name() == bucketName }) {
            s3Client.createBucket { it.bucket(bucketName) }
        }
    }

    @Test
    fun `uploads and downloads an attachment`() {
        val attachment = MockEntityFactory.attachment()
        val data = "hello world".toByteArray()

        bucket.upload(attachment, data)

        assertArrayEquals(data, bucket.download(attachment))
    }

    @Test
    fun `returns the size of an uploaded attachment and null for a missing one`() {
        val attachment = MockEntityFactory.attachment()

        assertNull(bucket.getSize(attachment))

        bucket.upload(attachment, ByteArray(1234))

        assertEquals(1234L, bucket.getSize(attachment))
    }

    @Test
    fun `signed upload url accepts content and signed download url serves it`() {
        val attachment = MockEntityFactory.attachment()
        val data = "signed content".toByteArray()

        val uploadRequest =
            HttpRequest
                .newBuilder(URI.create(bucket.getUploadUrl(attachment, data.size.toLong())))
                .header("Content-Type", attachment.contentType)
                .PUT(HttpRequest.BodyPublishers.ofByteArray(data))
                .build()
        assertEquals(200, http.send(uploadRequest, HttpResponse.BodyHandlers.discarding()).statusCode())

        val downloadRequest = HttpRequest.newBuilder(URI.create(bucket.getDownloadUrl(attachment))).GET().build()
        val response = http.send(downloadRequest, HttpResponse.BodyHandlers.ofByteArray())

        assertEquals(200, response.statusCode())
        assertArrayEquals(data, response.body())
    }

    // Floci does not validate signatures, so this pins what makes the limit safe on S3: with Content-Length signed, S3
    // answers 403 to an upload of any other size, without Content-Length, or with another Content-Type (checked
    // manually against LocalStack with S3_SKIP_SIGNATURE_VALIDATION=0).
    @Test
    fun `signs the content length into the upload url`() {
        val url = bucket.getUploadUrl(MockEntityFactory.attachment(), 1234)

        val signedHeaders =
            URI
                .create(url)
                .query
                .split("&")
                .first { it.startsWith("X-Amz-SignedHeaders=") }
                .substringAfter("=")
                .split(";")
        assertTrue("content-length" in signedHeaders, "signed headers: $signedHeaders")
    }
}

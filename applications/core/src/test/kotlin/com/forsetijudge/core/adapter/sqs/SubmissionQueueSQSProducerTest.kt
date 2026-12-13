package com.forsetijudge.core.adapter.sqs

import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.output.queue.SubmissionQueueProducer
import com.forsetijudge.core.testcontainer.TestContainerFloci
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.SpringBootTest
import org.testcontainers.junit.jupiter.Testcontainers
import tools.jackson.databind.ObjectMapper
import java.util.UUID

@Testcontainers
@SpringBootTest
class SubmissionQueueSQSProducerTest(
    private val objectMapper: ObjectMapper,
) : TestContainerFloci() {
    private val queueName = "test-submission-queue"
    private val producer = SubmissionQueueSQSProducer(sqsClient, objectMapper, queueName)

    @Test
    fun `sends many messages to the queue in batches`() {
        val batchQueueName = "test-submission-batch-queue"
        val queueUrl = sqsAsyncClient.createQueue { it.queueName(batchQueueName) }.get().queueUrl()
        val batchProducer = SubmissionQueueSQSProducer(sqsClient, objectMapper, batchQueueName)
        val submissionIds = List(23) { UUID.randomUUID() }

        batchProducer.produceAll(submissionIds.map(::message))

        val received = mutableSetOf<String>()
        repeat(10) {
            if (received.size == submissionIds.size) return@repeat
            sqsAsyncClient
                .receiveMessage { it.queueUrl(queueUrl).waitTimeSeconds(1).maxNumberOfMessages(10) }
                .get()
                .messages()
                .forEach { message ->
                    submissionIds.firstOrNull { message.body().contains(it.toString()) }?.let { received += it.toString() }
                    sqsAsyncClient.deleteMessage { it.queueUrl(queueUrl).receiptHandle(message.receiptHandle()) }.get()
                }
        }
        assertEquals(submissionIds.map { it.toString() }.toSet(), received)
    }

    @Test
    fun `sends nothing when there are no messages`() {
        producer.produceAll(emptyList())
    }

    @Test
    fun `sends the message to the queue`() {
        val queueUrl = sqsAsyncClient.createQueue { it.queueName(queueName) }.get().queueUrl()
        val submissionId = UUID.randomUUID()

        producer.produce(
            SubmissionQueueProducer.Message(
                contestId = UUID.randomUUID(),
                submissionId = submissionId,
                judgingId = UUID.randomUUID(),
                language = Submission.Language.entries.first(),
                codeId = UUID.randomUUID(),
                codeFilename = "main.txt",
                timeLimitMs = 1000,
                memoryLimitMb = 256,
                testCasesId = UUID.randomUUID(),
                checkerType = Problem.CheckerType.TOKENS,
                floatTolerance = null,
                checkerId = null,
                checkerFilename = null,
                checkerLanguage = null,
            ),
        )

        val messages =
            sqsAsyncClient
                .receiveMessage { it.queueUrl(queueUrl).waitTimeSeconds(5).maxNumberOfMessages(1) }
                .get()
                .messages()
        assertEquals(1, messages.size)
        assertTrue(messages[0].body().contains(submissionId.toString()))
    }

    private fun message(submissionId: UUID) =
        SubmissionQueueProducer.Message(
            contestId = UUID.randomUUID(),
            submissionId = submissionId,
            judgingId = UUID.randomUUID(),
            language = Submission.Language.entries.first(),
            codeId = UUID.randomUUID(),
            codeFilename = "main.txt",
            timeLimitMs = 1000,
            memoryLimitMb = 256,
            testCasesId = UUID.randomUUID(),
            checkerType = Problem.CheckerType.TOKENS,
            floatTolerance = null,
            checkerId = null,
            checkerFilename = null,
            checkerLanguage = null,
        )
}

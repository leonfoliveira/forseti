package com.forsetijudge.core.adapter.sqs.adapter

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import software.amazon.awssdk.services.sqs.SqsClient
import software.amazon.awssdk.services.sqs.model.BatchResultErrorEntry
import software.amazon.awssdk.services.sqs.model.SendMessageBatchRequest
import software.amazon.awssdk.services.sqs.model.SendMessageBatchResponse
import software.amazon.awssdk.services.sqs.model.SqsException
import tools.jackson.databind.ObjectMapper

class SQSProducerTest {
    private val sqsClient = mock<SqsClient>()
    private val objectMapper = mock<ObjectMapper>()
    private val producer = SQSProducer(sqsClient, objectMapper, "https://sqs/queue/test-queue")

    @Test
    fun `produceAll sends the messages in batches of ten`() {
        whenever(objectMapper.writeValueAsString(any())).thenAnswer { "\"${it.arguments[0]}\"" }
        whenever(sqsClient.sendMessageBatch(any<SendMessageBatchRequest>()))
            .thenReturn(SendMessageBatchResponse.builder().build())

        producer.produceAll((1..23).map { "message-$it" })

        val requests = argumentCaptor<SendMessageBatchRequest>()
        verify(sqsClient, times(3)).sendMessageBatch(requests.capture())
        assertEquals(listOf(10, 10, 3), requests.allValues.map { it.entries().size })
        requests.allValues.forEach { request ->
            assertEquals("https://sqs/queue/test-queue", request.queueUrl())
            assertEquals(
                request.entries().size,
                request
                    .entries()
                    .map { it.id() }
                    .toSet()
                    .size,
            )
        }
        assertEquals(
            "\"message-23\"",
            requests.allValues
                .last()
                .entries()
                .last()
                .messageBody(),
        )
    }

    @Test
    fun `produceAll does nothing when there are no messages`() {
        producer.produceAll(emptyList())

        verify(sqsClient, times(0)).sendMessageBatch(any<SendMessageBatchRequest>())
    }

    @Test
    fun `produceAll throws when SQS rejects a message of a batch`() {
        whenever(objectMapper.writeValueAsString(any())).thenReturn("{}")
        whenever(sqsClient.sendMessageBatch(any<SendMessageBatchRequest>())).thenReturn(
            SendMessageBatchResponse
                .builder()
                .failed(
                    BatchResultErrorEntry
                        .builder()
                        .id("0")
                        .code("InternalError")
                        .message("boom")
                        .build(),
                ).build(),
        )

        assertThrows<IllegalStateException> { producer.produceAll(listOf("a", "b")) }
    }

    @Test
    fun `produceAll rethrows when the request fails`() {
        whenever(objectMapper.writeValueAsString(any())).thenReturn("{}")
        whenever(sqsClient.sendMessageBatch(any<SendMessageBatchRequest>()))
            .thenThrow(SqsException.builder().message("down").build())

        assertThrows<SqsException> { producer.produceAll(listOf("a")) }
    }
}

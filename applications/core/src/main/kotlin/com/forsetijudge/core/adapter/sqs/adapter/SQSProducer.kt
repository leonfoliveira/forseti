package com.forsetijudge.core.adapter.sqs.adapter

import com.forsetijudge.core.util.Metrics
import com.forsetijudge.core.util.SafeLogger
import io.opentelemetry.api.common.Attributes
import software.amazon.awssdk.services.sqs.SqsClient
import software.amazon.awssdk.services.sqs.model.MessageAttributeValue
import software.amazon.awssdk.services.sqs.model.SendMessageBatchRequest
import software.amazon.awssdk.services.sqs.model.SendMessageBatchRequestEntry
import software.amazon.awssdk.services.sqs.model.SendMessageRequest
import tools.jackson.databind.ObjectMapper

class SQSProducer(
    private val sqsClient: SqsClient,
    private val objectMapper: ObjectMapper,
    private val queueUrl: String,
) {
    val logger = SafeLogger(this::class)

    private val queueName = queueUrl.substringAfterLast('/')

    /**
     * Produces a message to the SQS queue.
     *
     * @param message The message to be sent to the SQS queue.
     */
    fun produce(message: Any) {
        logger.info("Producing message to SQS queue=$queueName")

        val traceAttributes = buildTraceAttributes()

        val request =
            SendMessageRequest
                .builder()
                .queueUrl(queueUrl)
                .messageBody(objectMapper.writeValueAsString(message))
                .messageAttributes(traceAttributes)
                .build()

        var result = "success"
        try {
            sqsClient.sendMessage(request)
        } catch (e: Exception) {
            result = "failure"
            logger.error("Failed to produce message to SQS queue=$queueName", e)
            throw e
        } finally {
            Metrics.sqsMessagesProduced.add(
                1,
                Attributes
                    .builder()
                    .put("queue", queueName)
                    .put("result", result)
                    .build(),
            )
        }
    }

    /**
     * Produces many messages to the SQS queue, in batches of up to [MAX_BATCH_SIZE] messages per request.
     *
     * @param messages The messages to be sent to the SQS queue.
     * @throws IllegalStateException if SQS rejects any message of a batch.
     */
    fun produceAll(messages: List<Any>) {
        if (messages.isEmpty()) return
        logger.info("Producing ${messages.size} messages to SQS queue=$queueName")

        val traceAttributes = buildTraceAttributes()

        messages.chunked(MAX_BATCH_SIZE).forEach { chunk ->
            val request =
                SendMessageBatchRequest
                    .builder()
                    .queueUrl(queueUrl)
                    .entries(
                        chunk.mapIndexed { index, message ->
                            SendMessageBatchRequestEntry
                                .builder()
                                .id(index.toString())
                                .messageBody(objectMapper.writeValueAsString(message))
                                .messageAttributes(traceAttributes)
                                .build()
                        },
                    ).build()

            var failed = chunk.size
            try {
                val response = sqsClient.sendMessageBatch(request)
                failed = response.failed().size
                if (failed > 0) {
                    throw IllegalStateException(
                        "SQS rejected $failed of ${chunk.size} messages to queue=$queueName: " +
                            response.failed().joinToString { "${it.code()}: ${it.message()}" },
                    )
                }
            } catch (e: Exception) {
                logger.error("Failed to produce message batch to SQS queue=$queueName", e)
                throw e
            } finally {
                recordProduced(chunk.size - failed, "success")
                recordProduced(failed, "failure")
            }
        }
    }

    private fun buildTraceAttributes(): Map<String, MessageAttributeValue> =
        SQSTraceContext
            .inject()
            .mapValues { (_, value) ->
                MessageAttributeValue
                    .builder()
                    .dataType("String")
                    .stringValue(value)
                    .build()
            }

    private fun recordProduced(
        count: Int,
        result: String,
    ) {
        if (count == 0) return
        Metrics.sqsMessagesProduced.add(
            count.toLong(),
            Attributes
                .builder()
                .put("queue", queueName)
                .put("result", result)
                .build(),
        )
    }

    private companion object {
        const val MAX_BATCH_SIZE = 10
    }
}

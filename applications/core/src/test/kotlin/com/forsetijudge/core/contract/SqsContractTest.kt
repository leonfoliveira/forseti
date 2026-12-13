package com.forsetijudge.core.contract

import com.forsetijudge.core.adapter.sqs.SubmissionQueueSQSProducer
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.input.usecase.submission.FailSubmissionUseCase
import com.forsetijudge.core.port.input.usecase.submission.JudgeSubmissionUseCase
import com.forsetijudge.core.port.output.queue.SubmissionQueueProducer
import com.forsetijudge.core.worker.consumer.SubmissionFailedSQSConsumer
import com.forsetijudge.core.worker.consumer.SubmissionJudgedSQSConsumer
import com.networknt.schema.Schema
import com.networknt.schema.SchemaRegistry
import com.networknt.schema.SpecificationVersion
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import software.amazon.awssdk.services.sqs.SqsClient
import software.amazon.awssdk.services.sqs.model.SendMessageRequest
import tools.jackson.databind.DeserializationFeature
import tools.jackson.databind.JsonNode
import tools.jackson.module.kotlin.jacksonMapperBuilder
import java.nio.file.Files
import java.nio.file.Path
import java.util.UUID

/**
 * Contract tests of the SQS messages exchanged with autojudge, against the
 * JSON Schemas in contracts/sqs. Autojudge runs the mirror tests in
 * test/unit/test_contracts.py.
 */
class SqsContractTest {
    // Same deserialization behavior as the application's mapper (see JacksonConfig)
    private val objectMapper =
        jacksonMapperBuilder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build()
    private val contractsDir = Path.of(System.getProperty("contracts.dir", "../../contracts"), "sqs")
    private val registry = SchemaRegistry.withDefaultDialect(SpecificationVersion.DRAFT_2020_12)

    private val submissionJson = read("submission.schema.json")
    private val submissionJudgedJson = read("submission-judged.schema.json")

    private fun read(name: String): JsonNode = objectMapper.readTree(Files.readString(contractsDir.resolve(name)))

    private fun assertValid(
        schemaJson: JsonNode,
        message: JsonNode,
    ) {
        val schema: Schema = registry.getSchema(objectMapper.writeValueAsString(schemaJson))
        val errors =
            schema.validate(message) { context ->
                context.executionConfig { it.formatAssertionsEnabled(true) }
            }
        assertTrue(errors.isEmpty(), "Message $message violates the contract: $errors")
    }

    private fun examples(schemaJson: JsonNode): List<JsonNode> = schemaJson.get("examples").toList()

    private fun enumValues(
        schemaJson: JsonNode,
        property: String,
    ): Set<String> =
        schemaJson
            .get("properties")
            .get(property)
            .get("enum")
            .toList()
            .map { it.asString() }
            .toSet()

    @Test
    fun `schema examples satisfy their schemas`() {
        examples(submissionJson).forEach { assertValid(submissionJson, it) }
        examples(submissionJudgedJson).forEach { assertValid(submissionJudgedJson, it) }
    }

    @ParameterizedTest
    @EnumSource(Submission.Language::class)
    fun `produces submission messages valid against the contract`(language: Submission.Language) {
        val sqsClient = mock<SqsClient>()
        val producer = SubmissionQueueSQSProducer(sqsClient, objectMapper, "submission-queue")

        producer.produce(
            SubmissionQueueProducer.Message(
                contestId = UUID.randomUUID(),
                submissionId = UUID.randomUUID(),
                judgingId = UUID.randomUUID(),
                language = language,
                codeId = UUID.randomUUID(),
                codeFilename = "main.code",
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

        val request = argumentCaptor<SendMessageRequest>()
        verify(sqsClient).sendMessage(request.capture())
        assertValid(submissionJson, objectMapper.readTree(request.firstValue.messageBody()))
    }

    @Test
    fun `produces float checker messages valid against the contract`() {
        val sqsClient = mock<SqsClient>()
        val producer = SubmissionQueueSQSProducer(sqsClient, objectMapper, "submission-queue")

        producer.produce(
            SubmissionQueueProducer.Message(
                contestId = UUID.randomUUID(),
                submissionId = UUID.randomUUID(),
                judgingId = UUID.randomUUID(),
                language = Submission.Language.CPP_17,
                codeId = UUID.randomUUID(),
                codeFilename = "main.cpp",
                timeLimitMs = 1000,
                memoryLimitMb = 256,
                testCasesId = UUID.randomUUID(),
                checkerType = Problem.CheckerType.FLOAT,
                floatTolerance = 1e-6,
                checkerId = null,
                checkerFilename = null,
                checkerLanguage = null,
            ),
        )

        val request = argumentCaptor<SendMessageRequest>()
        verify(sqsClient).sendMessage(request.capture())
        assertValid(submissionJson, objectMapper.readTree(request.firstValue.messageBody()))
    }

    @Test
    fun `produces custom checker messages valid against the contract`() {
        val sqsClient = mock<SqsClient>()
        val producer = SubmissionQueueSQSProducer(sqsClient, objectMapper, "submission-queue")

        producer.produce(
            SubmissionQueueProducer.Message(
                contestId = UUID.randomUUID(),
                submissionId = UUID.randomUUID(),
                judgingId = UUID.randomUUID(),
                language = Submission.Language.PYTHON_312,
                codeId = UUID.randomUUID(),
                codeFilename = "main.py",
                timeLimitMs = 1000,
                memoryLimitMb = 256,
                testCasesId = UUID.randomUUID(),
                checkerType = Problem.CheckerType.CUSTOM,
                floatTolerance = null,
                checkerId = UUID.randomUUID(),
                checkerFilename = "Checker.java",
                checkerLanguage = Submission.Language.JAVA_21,
            ),
        )

        val request = argumentCaptor<SendMessageRequest>()
        verify(sqsClient).sendMessage(request.capture())
        assertValid(submissionJson, objectMapper.readTree(request.firstValue.messageBody()))
    }

    @Test
    fun `checker types match the contract`() {
        assertEquals(
            enumValues(submissionJson, "checkerType"),
            Problem.CheckerType.entries
                .map { it.name }
                .toSet(),
        )
    }

    @Test
    fun `submission languages match the contract`() {
        assertEquals(
            enumValues(submissionJson, "language"),
            Submission.Language.entries
                .map { it.name }
                .toSet(),
        )
    }

    @Test
    fun `parses every judged answer of the contract`() {
        val coreAnswers =
            Submission.Answer.entries
                .map { it.name }
                .toSet()

        assertTrue(
            coreAnswers.containsAll(enumValues(submissionJudgedJson, "answer")),
            "Core does not know some answers of the contract",
        )
    }

    @Test
    fun `consumes judged examples of the contract`() {
        val judgeSubmissionUseCase = mock<JudgeSubmissionUseCase>()
        val consumer =
            SubmissionJudgedSQSConsumer(mock(), "submission-judged-queue", judgeSubmissionUseCase, objectMapper)

        examples(submissionJudgedJson).forEach { example ->
            consumer.handle(objectMapper.writeValueAsString(example))

            verify(judgeSubmissionUseCase).execute(
                JudgeSubmissionUseCase.Command(
                    submissionId = UUID.fromString(example.get("submissionId").asString()),
                    judgingId = UUID.fromString(example.get("judgingId").asString()),
                    answer = Submission.Answer.valueOf(example.get("answer").asString()),
                    totalTestCases = example.get("totalTestCases").asInt(),
                    approvedTestCases = example.get("approvedTestCases").asInt(),
                    maxCpuTimeMs = example.get("maxCpuTimeMs").takeUnless { it.isNull }?.asLong(),
                    maxClockTimeMs = example.get("maxClockTimeMs").takeUnless { it.isNull }?.asLong(),
                    maxPeakMemoryKb = example.get("maxPeakMemoryKb").takeUnless { it.isNull }?.asLong(),
                    outputId =
                        example
                            .get("outputId")
                            .takeUnless { it.isNull }
                            ?.asString()
                            ?.let(UUID::fromString),
                ),
            )
        }
    }

    @Test
    fun `consumes failed submission examples of the contract`() {
        val failSubmissionUseCase = mock<FailSubmissionUseCase>()
        val consumer =
            SubmissionFailedSQSConsumer(mock(), "submission-failed-queue", failSubmissionUseCase, objectMapper)

        examples(submissionJson).forEach { example ->
            consumer.handle(objectMapper.writeValueAsString(example))

            verify(failSubmissionUseCase).execute(
                FailSubmissionUseCase.Command(
                    submissionId = UUID.fromString(example.get("submissionId").asString()),
                    judgingId = UUID.fromString(example.get("judgingId").asString()),
                ),
            )
        }
    }
}

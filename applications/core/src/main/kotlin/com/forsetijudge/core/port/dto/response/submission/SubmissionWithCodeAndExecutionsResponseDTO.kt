package com.forsetijudge.core.port.dto.response.submission

import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.response.attachment.AttachmentResponseDTO
import com.forsetijudge.core.port.dto.response.attachment.toResponseDTO
import com.forsetijudge.core.port.dto.response.execution.ExecutionResponseDTO
import com.forsetijudge.core.port.dto.response.execution.toResponseDTO
import java.io.Serializable
import java.time.OffsetDateTime
import java.util.UUID

data class SubmissionWithCodeAndExecutionsResponseDTO(
    val id: UUID,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
    val memberId: UUID,
    val problemId: UUID,
    val language: Submission.Language,
    val status: Submission.Status,
    val answer: Submission.Answer?,
    val recommendedAnswer: Submission.Answer?,
    val code: AttachmentResponseDTO,
    val executions: List<ExecutionResponseDTO>,
    val version: Long,
) : Serializable

/**
 * @param executions The executions of this submission, in the order they must be listed.
 */
fun Submission.toWithCodeAndExecutionResponseDTO(executions: List<Execution>): SubmissionWithCodeAndExecutionsResponseDTO =
    SubmissionWithCodeAndExecutionsResponseDTO(
        id = id,
        createdAt = createdAt,
        updatedAt = updatedAt,
        memberId = member.id,
        problemId = problem.id,
        language = language,
        status = status,
        answer = answer,
        recommendedAnswer = recommendedAnswer,
        code = code.toResponseDTO(),
        executions = executions.map { it.toResponseDTO() },
        version = version,
    )

/**
 * Maps each submission with its own executions, taken from [executions] keeping their order.
 *
 * @param executions The executions of the submissions, as loaded together.
 */
fun List<Submission>.toWithCodeAndExecutionResponseDTOs(executions: List<Execution>): List<SubmissionWithCodeAndExecutionsResponseDTO> {
    val executionsBySubmissionId = executions.groupBy { it.submission.id }
    return map { it.toWithCodeAndExecutionResponseDTO(executionsBySubmissionId[it.id] ?: emptyList()) }
}

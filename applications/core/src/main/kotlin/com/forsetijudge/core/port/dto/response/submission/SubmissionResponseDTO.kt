package com.forsetijudge.core.port.dto.response.submission

import com.forsetijudge.core.domain.entity.Submission
import java.io.Serializable
import java.time.OffsetDateTime
import java.util.UUID

data class SubmissionResponseDTO(
    val id: UUID,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
    val memberId: UUID,
    val problemId: UUID,
    val language: Submission.Language,
    val status: Submission.Status,
    val answer: Submission.Answer?,
    val version: Long,
) : Serializable

fun Submission.toResponseDTO(): SubmissionResponseDTO =
    SubmissionResponseDTO(
        id = id,
        createdAt = createdAt,
        updatedAt = updatedAt,
        memberId = member.id,
        problemId = problem.id,
        language = language,
        status = status,
        answer = answer,
        version = version,
    )

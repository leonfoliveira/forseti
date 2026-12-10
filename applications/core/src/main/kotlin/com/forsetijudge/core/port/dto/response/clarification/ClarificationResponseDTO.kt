package com.forsetijudge.core.port.dto.response.clarification

import com.forsetijudge.core.domain.entity.Clarification
import java.time.OffsetDateTime
import java.util.UUID

data class ClarificationResponseDTO(
    val id: UUID,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
    val problemId: UUID?,
    val memberId: UUID,
    val text: String,
    val answer: Answer?,
    val isPublic: Boolean,
    val version: Long,
) {
    data class Answer(
        val memberId: UUID,
        val text: String,
        val createdAt: OffsetDateTime,
    )
}

fun Clarification.toResponseDTO(): ClarificationResponseDTO =
    ClarificationResponseDTO(
        id = id,
        createdAt = createdAt,
        updatedAt = updatedAt,
        problemId = problem?.id,
        memberId = member.id,
        text = text,
        answer = answer?.let { ClarificationResponseDTO.Answer(it.member.id, it.text, it.createdAt) },
        isPublic = isPublic,
        version = version,
    )

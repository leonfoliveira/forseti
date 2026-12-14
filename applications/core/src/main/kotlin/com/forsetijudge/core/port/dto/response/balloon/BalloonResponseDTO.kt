package com.forsetijudge.core.port.dto.response.balloon

import com.forsetijudge.core.domain.entity.Balloon
import java.time.OffsetDateTime
import java.util.UUID

data class BalloonResponseDTO(
    val id: UUID,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
    val memberId: UUID,
    val problemId: UUID,
    val submissionId: UUID,
    val submittedAt: OffsetDateTime,
    val deliveredAt: OffsetDateTime?,
    val version: Long,
)

fun Balloon.toResponseDTO(): BalloonResponseDTO =
    BalloonResponseDTO(
        id = this.id,
        createdAt = this.createdAt,
        updatedAt = this.updatedAt,
        memberId = this.member.id,
        problemId = this.problem.id,
        submissionId = this.submission.id,
        submittedAt = this.submission.createdAt,
        deliveredAt = this.deliveredAt,
        version = this.version,
    )

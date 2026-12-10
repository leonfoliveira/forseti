package com.forsetijudge.core.port.dto.response.announcement

import com.forsetijudge.core.domain.entity.Announcement
import java.io.Serializable
import java.time.OffsetDateTime
import java.util.UUID

data class AnnouncementResponseDTO(
    val id: UUID,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
    val memberId: UUID,
    val text: String,
    val version: Long,
) : Serializable

fun Announcement.toResponseDTO(): AnnouncementResponseDTO =
    AnnouncementResponseDTO(
        id = id,
        createdAt = createdAt,
        updatedAt = updatedAt,
        memberId = member.id,
        text = text,
        version = version,
    )

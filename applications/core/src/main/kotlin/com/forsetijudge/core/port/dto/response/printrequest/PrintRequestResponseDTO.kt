package com.forsetijudge.core.port.dto.response.printrequest

import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.port.dto.response.attachment.AttachmentResponseDTO
import com.forsetijudge.core.port.dto.response.attachment.toResponseDTO
import com.forsetijudge.core.port.dto.response.member.MemberResponseDTO
import com.forsetijudge.core.port.dto.response.member.toResponseDTO
import java.time.OffsetDateTime
import java.util.UUID

data class PrintRequestResponseDTO(
    val id: UUID,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
    val member: MemberResponseDTO,
    val attachment: AttachmentResponseDTO,
    val status: PrintRequest.Status,
    val version: Long,
)

fun PrintRequest.toResponseDTO(): PrintRequestResponseDTO =
    PrintRequestResponseDTO(
        id = this.id,
        createdAt = this.createdAt,
        updatedAt = this.updatedAt,
        member = this.member.toResponseDTO(),
        attachment = this.attachment.toResponseDTO(),
        status = this.status,
        version = this.version,
    )

package com.forsetijudge.core.port.dto.response.execution

import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.response.attachment.AttachmentResponseDTO
import com.forsetijudge.core.port.dto.response.attachment.toResponseDTO
import java.io.Serializable
import java.time.OffsetDateTime

data class ExecutionResponseDTO(
    val id: String,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
    val answer: Submission.Answer,
    val totalTestCases: Int,
    val approvedTestCases: Int,
    val maxCpuTimeMs: Long?,
    val maxClockTimeMs: Long?,
    val maxPeakMemoryKb: Long?,
    val output: AttachmentResponseDTO?,
    val version: Long,
) : Serializable

fun Execution.toResponseDTO(): ExecutionResponseDTO =
    ExecutionResponseDTO(
        id = id.toString(),
        createdAt = createdAt,
        updatedAt = updatedAt,
        answer = answer,
        totalTestCases = totalTestCases,
        approvedTestCases = acceptedTestCases,
        maxCpuTimeMs = maxCpuTimeMs,
        maxClockTimeMs = maxClockTimeMs,
        maxPeakMemoryKb = maxPeakMemoryKb,
        output = output?.toResponseDTO(),
        version = version,
    )

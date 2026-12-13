package com.forsetijudge.core.api.http.dto.request.contest

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.forsetijudge.core.api.http.dto.request.attachment.AttachmentRequestBodyDTO
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import java.time.OffsetDateTime
import java.util.UUID
import com.forsetijudge.core.domain.entity.Problem as ProblemEntity

@JsonIgnoreProperties(ignoreUnknown = true)
data class UpdateContestRequestBodyDTO(
    val version: Long,
    val slug: String,
    val title: String,
    val languages: List<Submission.Language>,
    val startAt: OffsetDateTime,
    val endAt: OffsetDateTime,
    val autoFreezeAt: OffsetDateTime?,
    val ipCIDRs: List<String>,
    val settings: Settings,
    val members: List<Member>,
    val problems: List<Problem>,
) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    data class Member(
        val id: UUID? = null,
        val type: Member.Type,
        val name: String,
        val login: String,
        val password: String? = null,
        val ip: String? = null,
    )

    @JsonIgnoreProperties(ignoreUnknown = true)
    data class Problem(
        val id: UUID? = null,
        val letter: Char,
        val color: String,
        val title: String,
        val description: AttachmentRequestBodyDTO,
        val timeLimitMs: Int,
        val memoryLimitMb: Int,
        val testCases: AttachmentRequestBodyDTO,
        val checkerType: ProblemEntity.CheckerType = ProblemEntity.CheckerType.TOKENS,
        val floatTolerance: Double? = null,
        val checker: AttachmentRequestBodyDTO? = null,
        val checkerLanguage: Submission.Language? = null,
    )

    @JsonIgnoreProperties(ignoreUnknown = true)
    data class Settings(
        val autoJudgeMode: Contest.AutoJudgeMode,
        val isClarificationEnabled: Boolean,
        val isPrintRequestEnabled: Boolean,
        val isBalloonEnabled: Boolean,
        val isSpectatorEnabled: Boolean,
    )
}

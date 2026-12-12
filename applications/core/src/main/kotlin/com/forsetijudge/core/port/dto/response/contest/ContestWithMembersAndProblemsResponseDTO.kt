package com.forsetijudge.core.port.dto.response.contest

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.response.member.MemberWithLoginResponseDTO
import com.forsetijudge.core.port.dto.response.member.toWithLoginResponseDTO
import com.forsetijudge.core.port.dto.response.problem.ProblemWithTestCasesResponseDTO
import com.forsetijudge.core.port.dto.response.problem.toWithTestCasesResponseDTO
import java.io.Serializable
import java.time.OffsetDateTime
import java.util.UUID

data class ContestWithMembersAndProblemsResponseDTO(
    val id: UUID,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
    val slug: String,
    val title: String,
    val languages: List<Submission.Language>,
    val startAt: OffsetDateTime,
    val endAt: OffsetDateTime,
    val autoFreezeAt: OffsetDateTime?,
    val frozenAt: OffsetDateTime?,
    val pausedAt: OffsetDateTime?,
    val ipCIDRs: List<String>,
    val settings: Contest.Settings,
    val members: List<MemberWithLoginResponseDTO>,
    val problems: List<ProblemWithTestCasesResponseDTO>,
    val version: Long,
) : Serializable

/**
 * @param members The members of the contest, in the order they must be listed.
 * @param problems The problems of the contest, in the order they must be listed.
 */
fun Contest.toWithMembersAndProblemsResponseDTO(
    members: List<Member>,
    problems: List<Problem>,
): ContestWithMembersAndProblemsResponseDTO =
    ContestWithMembersAndProblemsResponseDTO(
        id = this.id,
        createdAt = this.createdAt,
        updatedAt = this.updatedAt,
        slug = this.slug,
        title = this.title,
        languages = this.languages,
        startAt = this.startAt,
        endAt = this.endAt,
        autoFreezeAt = this.autoFreezeAt,
        frozenAt = this.frozenAt,
        pausedAt = this.pausedAt,
        ipCIDRs = this.ipCIDRs,
        settings = this.settings,
        members = members.map { it.toWithLoginResponseDTO() },
        problems = problems.map { it.toWithTestCasesResponseDTO() },
        version = this.version,
    )

package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.config.JacksonConfig
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.response.attachment.AttachmentResponseDTO
import com.forsetijudge.core.port.dto.response.contest.ContestResponseDTO
import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.AdminDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.AuditorDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.ContestantDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.JudgeDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.SpectatorDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.StaffDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.leaderboard.LeaderboardResponseDTO
import com.forsetijudge.core.port.dto.response.printrequest.PrintRequestResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeResponseDTO
import org.springframework.http.converter.json.JacksonJsonHttpMessageConverter
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import tools.jackson.databind.DeserializationFeature
import tools.jackson.databind.json.JsonMapper
import tools.jackson.databind.module.SimpleModule
import tools.jackson.module.kotlin.KotlinModule
import java.time.OffsetDateTime
import java.util.UUID

internal object MockMvcTestSupport {
    private val messageConverter =
        JacksonJsonHttpMessageConverter(
            JsonMapper
                .builder()
                .addModules(
                    KotlinModule.Builder().build(),
                    SimpleModule().addSerializer(
                        OffsetDateTime::class.java,
                        JacksonConfig.OffsetDateTimeSerializer(),
                    ),
                ).disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build(),
        )

    fun mvc(controller: Any): MockMvc =
        MockMvcBuilders
            .standaloneSetup(controller)
            .setMessageConverters(messageConverter)
            .build()

    fun contestResponse(id: UUID = UUID.randomUUID()) =
        ContestResponseDTO(
            id = id,
            createdAt = timestamp,
            updatedAt = timestamp,
            slug = "sample-contest",
            title = "Sample contest",
            languages = listOf(Submission.Language.CPP_17),
            startAt = timestamp.plusHours(1),
            endAt = timestamp.plusHours(2),
            autoFreezeAt = timestamp.plusHours(1).plusMinutes(30),
            frozenAt = null,
            pausedAt = null,
            settings =
                Contest.Settings(
                    autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                    isClarificationEnabled = true,
                    isPrintRequestEnabled = true,
                    isBalloonEnabled = true,
                    isSpectatorEnabled = true,
                ),
            ipCIDRs = listOf("192.168.0.1/24"),
            version = 1,
        )

    fun contestWithDetailsResponse(id: UUID = UUID.randomUUID()) =
        ContestWithMembersAndProblemsResponseDTO(
            id = id,
            createdAt = timestamp,
            updatedAt = timestamp,
            slug = "sample-contest",
            title = "Sample contest",
            languages = listOf(Submission.Language.CPP_17),
            startAt = timestamp.plusHours(1),
            endAt = timestamp.plusHours(2),
            autoFreezeAt = timestamp.plusHours(1).plusMinutes(30),
            frozenAt = null,
            pausedAt = null,
            settings =
                Contest.Settings(
                    autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                    isClarificationEnabled = true,
                    isPrintRequestEnabled = true,
                    isBalloonEnabled = true,
                    isSpectatorEnabled = true,
                ),
            ipCIDRs = listOf("192.168.0.1/24"),
            members = emptyList(),
            problems = emptyList(),
            version = 1,
        )

    fun adminDashboardResponse(id: UUID = UUID.randomUUID()) =
        AdminDashboardResponseDTO(
            contest = contestResponse(id),
            frozenLeaderboard = leaderboardResponse(),
            leaderboard = leaderboardResponse(),
            members = emptyList(),
            problems = emptyList(),
            submissions = emptyList(),
            announcements = emptyList(),
            clarifications = emptyList(),
            printRequests = emptyList(),
            balloons = emptyList(),
        )

    fun auditorDashboardResponse(id: UUID = UUID.randomUUID()) =
        AuditorDashboardResponseDTO(
            contest = contestResponse(id),
            frozenLeaderboard = leaderboardResponse(),
            leaderboard = leaderboardResponse(),
            members = emptyList(),
            problems = emptyList(),
            submissions = emptyList(),
            announcements = emptyList(),
            clarifications = emptyList(),
            printRequests = emptyList(),
            balloons = emptyList(),
        )

    fun contestantDashboardResponse(id: UUID = UUID.randomUUID()) =
        ContestantDashboardResponseDTO(
            contest = contestResponse(id),
            leaderboard = leaderboardResponse(),
            members = emptyList(),
            problems = emptyList(),
            submissions = emptyList(),
            memberSubmissions = emptyList(),
            announcements = emptyList(),
            clarifications = emptyList(),
            printRequests = emptyList(),
        )

    fun spectatorDashboardResponse(id: UUID = UUID.randomUUID()) =
        SpectatorDashboardResponseDTO(
            contest = contestResponse(id),
            leaderboard = leaderboardResponse(),
            members = emptyList(),
            problems = emptyList(),
            submissions = emptyList(),
            announcements = emptyList(),
            clarifications = emptyList(),
        )

    fun judgeDashboardResponse(id: UUID = UUID.randomUUID()) =
        JudgeDashboardResponseDTO(
            contest = contestResponse(id),
            frozenLeaderboard = leaderboardResponse(),
            leaderboard = leaderboardResponse(),
            members = emptyList(),
            problems = emptyList(),
            submissions = emptyList(),
            announcements = emptyList(),
            clarifications = emptyList(),
        )

    fun staffDashboardResponse(id: UUID = UUID.randomUUID()) =
        StaffDashboardResponseDTO(
            contest = contestResponse(id),
            frozenLeaderboard = leaderboardResponse(),
            leaderboard = leaderboardResponse(),
            members = emptyList(),
            problems = emptyList(),
            submissions = emptyList(),
            announcements = emptyList(),
            clarifications = emptyList(),
            printRequests = emptyList(),
            balloons = emptyList(),
        )

    fun submissionResponse(
        id: UUID = UUID.randomUUID(),
        memberId: UUID = UUID.randomUUID(),
        problemId: UUID = UUID.randomUUID(),
        codeId: UUID = UUID.randomUUID(),
    ): SubmissionWithCodeResponseDTO {
        val code = codeAttachment(codeId)
        return SubmissionWithCodeResponseDTO(
            id = id,
            createdAt = timestamp,
            updatedAt = timestamp,
            memberId = memberId,
            problemId = problemId,
            language = Submission.Language.CPP_17,
            status = Submission.Status.JUDGING,
            answer = null,
            code = code,
            version = 1,
        )
    }

    fun submissionWithCodeResponse(
        id: UUID = UUID.randomUUID(),
        memberId: UUID = UUID.randomUUID(),
        problemId: UUID = UUID.randomUUID(),
        codeId: UUID = UUID.randomUUID(),
    ): SubmissionWithCodeResponseDTO {
        val code = codeAttachment(codeId)
        return SubmissionWithCodeResponseDTO(
            id = id,
            createdAt = timestamp,
            updatedAt = timestamp,
            memberId = memberId,
            problemId = problemId,
            language = Submission.Language.CPP_17,
            status = Submission.Status.JUDGING,
            answer = null,
            code = code,
            version = 1,
        )
    }

    fun submissionWithExecutionsResponse(
        id: UUID = UUID.randomUUID(),
        memberId: UUID = UUID.randomUUID(),
        problemId: UUID = UUID.randomUUID(),
        codeId: UUID = UUID.randomUUID(),
    ): SubmissionWithCodeAndExecutionsResponseDTO {
        val code = codeAttachment(codeId)
        return SubmissionWithCodeAndExecutionsResponseDTO(
            id = id,
            createdAt = timestamp,
            updatedAt = timestamp,
            memberId = memberId,
            problemId = problemId,
            language = Submission.Language.CPP_17,
            status = Submission.Status.JUDGED,
            answer = Submission.Answer.ACCEPTED,
            recommendedAnswer = null,
            code = code,
            executions = emptyList(),
            version = 1,
        )
    }

    fun printRequestResponse(
        id: UUID = UUID.randomUUID(),
        memberId: UUID = UUID.randomUUID(),
        attachmentId: UUID = UUID.randomUUID(),
    ): PrintRequestResponseDTO {
        val attachment = codeAttachment(attachmentId)
        return PrintRequestResponseDTO(
            id = id,
            createdAt = timestamp,
            updatedAt = timestamp,
            memberId = memberId,
            attachment = attachment,
            status = PrintRequest.Status.COMPLETED,
            version = 1,
        )
    }

    private fun codeAttachment(id: UUID) =
        AttachmentResponseDTO(
            id = id,
            createdAt = timestamp,
            updatedAt = timestamp,
            filename = "main.cpp",
            contentType = "text/plain",
            context = com.forsetijudge.core.domain.entity.Attachment.Context.SUBMISSION_CODE,
            version = 1,
        )

    private fun leaderboardResponse() = LeaderboardResponseDTO(false, emptyList())

    private val timestamp = OffsetDateTime.parse("2026-10-02T12:00:00Z")
}

package com.forsetijudge.core.port.dto.response.dashboard

import com.forsetijudge.core.domain.model.dashboard.AdminDashboard
import com.forsetijudge.core.port.dto.response.announcement.AnnouncementResponseDTO
import com.forsetijudge.core.port.dto.response.announcement.toResponseDTO
import com.forsetijudge.core.port.dto.response.balloon.BalloonResponseDTO
import com.forsetijudge.core.port.dto.response.balloon.toResponseDTO
import com.forsetijudge.core.port.dto.response.clarification.ClarificationResponseDTO
import com.forsetijudge.core.port.dto.response.clarification.toResponseDTO
import com.forsetijudge.core.port.dto.response.contest.ContestResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toResponseDTO
import com.forsetijudge.core.port.dto.response.leaderboard.LeaderboardResponseDTO
import com.forsetijudge.core.port.dto.response.leaderboard.toResponseDTO
import com.forsetijudge.core.port.dto.response.member.MemberWithLoginResponseDTO
import com.forsetijudge.core.port.dto.response.member.toWithLoginResponseDTO
import com.forsetijudge.core.port.dto.response.printrequest.PrintRequestResponseDTO
import com.forsetijudge.core.port.dto.response.printrequest.toResponseDTO
import com.forsetijudge.core.port.dto.response.problem.ProblemWithTestCasesResponseDTO
import com.forsetijudge.core.port.dto.response.problem.toWithTestCasesResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTOs

data class AdminDashboardResponseDTO(
    val contest: ContestResponseDTO,
    val frozenLeaderboard: LeaderboardResponseDTO,
    val leaderboard: LeaderboardResponseDTO,
    val members: List<MemberWithLoginResponseDTO>,
    val problems: List<ProblemWithTestCasesResponseDTO>,
    val submissions: List<SubmissionWithCodeAndExecutionsResponseDTO>,
    val announcements: List<AnnouncementResponseDTO>,
    val clarifications: List<ClarificationResponseDTO>,
    val printRequests: List<PrintRequestResponseDTO>,
    val balloons: List<BalloonResponseDTO>,
)

fun AdminDashboard.toResponseDTO(): AdminDashboardResponseDTO =
    AdminDashboardResponseDTO(
        contest = contest.toResponseDTO(),
        frozenLeaderboard = frozenLeaderboard.toResponseDTO(),
        leaderboard = leaderboard.toResponseDTO(),
        members = members.map { it.toWithLoginResponseDTO() },
        problems = problems.map { it.toWithTestCasesResponseDTO() },
        submissions = submissions.toWithCodeAndExecutionResponseDTOs(executions),
        announcements = announcements.map { it.toResponseDTO() },
        clarifications = clarifications.map { it.toResponseDTO() },
        printRequests = printRequests.map { it.toResponseDTO() },
        balloons = balloons.map { it.toResponseDTO() },
    )

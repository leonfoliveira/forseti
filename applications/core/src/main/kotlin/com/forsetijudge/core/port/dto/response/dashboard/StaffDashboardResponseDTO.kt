package com.forsetijudge.core.port.dto.response.dashboard

import com.forsetijudge.core.domain.model.dashboard.StaffDashboard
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
import com.forsetijudge.core.port.dto.response.member.MemberResponseDTO
import com.forsetijudge.core.port.dto.response.member.toResponseDTO
import com.forsetijudge.core.port.dto.response.printrequest.PrintRequestResponseDTO
import com.forsetijudge.core.port.dto.response.printrequest.toResponseDTO
import com.forsetijudge.core.port.dto.response.problem.ProblemResponseDTO
import com.forsetijudge.core.port.dto.response.problem.toResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeResponseDTO

data class StaffDashboardResponseDTO(
    val contest: ContestResponseDTO,
    val leaderboard: LeaderboardResponseDTO,
    val frozenLeaderboard: LeaderboardResponseDTO,
    val members: List<MemberResponseDTO>,
    val problems: List<ProblemResponseDTO>,
    val submissions: List<SubmissionWithCodeResponseDTO>,
    val announcements: List<AnnouncementResponseDTO>,
    val clarifications: List<ClarificationResponseDTO>,
    val printRequests: List<PrintRequestResponseDTO>,
    val balloons: List<BalloonResponseDTO>,
)

fun StaffDashboard.toResponseDTO(): StaffDashboardResponseDTO =
    StaffDashboardResponseDTO(
        contest = contest.toResponseDTO(),
        leaderboard = leaderboard.toResponseDTO(),
        frozenLeaderboard = frozenLeaderboard.toResponseDTO(),
        members = members.map { it.toResponseDTO() },
        problems = problems.map { it.toResponseDTO() },
        submissions = submissions.map { it.toWithCodeResponseDTO() },
        announcements = announcements.map { it.toResponseDTO() },
        clarifications = clarifications.map { it.toResponseDTO() },
        printRequests = printRequests.map { it.toResponseDTO() },
        balloons = balloons.map { it.toResponseDTO() },
    )

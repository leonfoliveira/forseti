package com.forsetijudge.core.application.service.dashboard

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardBuilder
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.domain.model.dashboard.StaffDashboard
import com.forsetijudge.core.port.dto.response.dashboard.StaffDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.toResponseDTO
import com.forsetijudge.core.port.input.usecase.dashboard.BuildStaffDashboardUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class BuildStaffDashboardService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val announcementRepository: AnnouncementRepository,
    private val submissionRepository: SubmissionRepository,
    private val clarificationRepository: ClarificationRepository,
    private val printRequestRepository: PrintRequestRepository,
    private val balloonRepository: BalloonRepository,
    private val leaderboardBuilder: LeaderboardBuilder,
) : BuildStaffDashboardUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Builds the staff dashboard by aggregating various metrics and information relevant to staffs.
     *
     * @param command The command containing the necessary parameters to build the staff dashboard.
     *
     * @return An StaffDashboardResponseDTO containing the aggregated data for the staff dashboard.
     */
    @Transactional(readOnly = true)
    override fun execute(command: BuildStaffDashboardUseCase.Command): StaffDashboardResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Building staff dashboard")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.STAFF)
            .throwIfErrors()

        val frozenLeaderboard = leaderboardBuilder.get(contest = contest, isFrozen = true)
        val leaderboard = leaderboardBuilder.get(contest = contest, isFrozen = false)
        val submissions = submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)
        val clarifications =
            clarificationRepository.findPageByContestIdAndIsPublic(contest.id, null, Params.PAGE_SIZE)
        val printRequests = printRequestRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)

        val dashboard =
            StaffDashboard(
                contest = contest,
                frozenLeaderboard = frozenLeaderboard,
                leaderboard = leaderboard,
                members = memberRepository.findAllByContestIdOrRoot(contest.id),
                problems = problemRepository.findAllByContestId(contest.id),
                submissions = submissions,
                announcements = announcementRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE),
                clarifications = clarifications,
                printRequests = printRequests,
                balloons =
                    if (contest.settings.isBalloonEnabled) {
                        balloonRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)
                    } else {
                        emptyList()
                    },
            )

        return dashboard.toResponseDTO()
    }
}

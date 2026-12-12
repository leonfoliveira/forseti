package com.forsetijudge.core.application.service.dashboard

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardBuilder
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.domain.model.dashboard.ContestantDashboard
import com.forsetijudge.core.port.dto.response.dashboard.ContestantDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.toResponseDTO
import com.forsetijudge.core.port.input.usecase.dashboard.BuildContestantDashboardUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class BuildContestantDashboardService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val announcementRepository: AnnouncementRepository,
    private val submissionRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val clarificationRepository: ClarificationRepository,
    private val printRequestRepository: PrintRequestRepository,
    private val leaderboardBuilder: LeaderboardBuilder,
    private val dateTimeUtil: DateTimeUtil,
) : BuildContestantDashboardUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Builds the contestant dashboard by aggregating various metrics and information relevant to contestants.
     *
     * @param command The command containing the necessary parameters to build the contestant dashboard.
     *
     * @return An ContestantDashboardResultDTO containing the aggregated data for the contestant dashboard.
     */
    @Transactional(readOnly = true)
    override fun execute(command: BuildContestantDashboardUseCase.Command): ContestantDashboardResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Building contestant dashboard")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT)
            .requireContestStarted(dateTimeUtil.now())
            .throwIfErrors()

        val leaderboard = leaderboardBuilder.get(contest = contest, isFrozen = contest.isFrozen(dateTimeUtil.now()))
        val submissions =
            if (contest.isFrozen(dateTimeUtil.now())) {
                frozenSubmissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE).map { it.unfreeze() }
            } else {
                submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)
            }
        val memberSubmissions = submissionRepository.findPageByContestIdAndMemberId(contest.id, contextMemberId, null, Params.PAGE_SIZE)
        val clarifications =
            clarificationRepository.findPageByContestIdAndMemberIdOrIsPublic(contest.id, contextMemberId, null, Params.PAGE_SIZE)
        val printRequests = printRequestRepository.findPageByContestIdAndMemberId(contest.id, contextMemberId, null, Params.PAGE_SIZE)

        val dashboard =
            ContestantDashboard(
                contest = contest,
                leaderboard = leaderboard,
                members = memberRepository.findAllByContestIdOrRoot(contest.id),
                problems = problemRepository.findAllByContestId(contest.id),
                submissions = submissions,
                memberSubmissions = memberSubmissions,
                announcements = announcementRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE),
                clarifications = clarifications,
                printRequests = printRequests,
            )

        return dashboard.toResponseDTO()
    }
}

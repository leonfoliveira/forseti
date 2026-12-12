package com.forsetijudge.core.application.service.dashboard

import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardBuilder
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.domain.model.dashboard.SpectatorDashboard
import com.forsetijudge.core.port.dto.response.dashboard.SpectatorDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.toResponseDTO
import com.forsetijudge.core.port.input.usecase.dashboard.BuildSpectatorDashboardUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class BuildSpectatorDashboardService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val announcementRepository: AnnouncementRepository,
    private val submissionRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val clarificationRepository: ClarificationRepository,
    private val leaderboardBuilder: LeaderboardBuilder,
    private val dateTimeUtil: DateTimeUtil,
) : BuildSpectatorDashboardUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Builds the spectator dashboard by aggregating various metrics and information relevant to spectators.
     *
     * @param command The command containing the necessary parameters to build the spectator dashboard.
     *
     * @return An BuildSpectatorDashboardUseCase containing the aggregated data for the spectator dashboard.
     */
    @Transactional(readOnly = true)
    override fun execute(command: BuildSpectatorDashboardUseCase.Command): SpectatorDashboardResponseDTO {
        logger.info("Building spectator dashboard")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")

        ContestAuthorizer(contest)
            .requireContestStarted(dateTimeUtil.now())
            .throwIfErrors()

        if (!contest.settings.isSpectatorEnabled) {
            throw ForbiddenException("Spectator is not enabled for contest with id ${command.contestId}")
        }

        val leaderboard = leaderboardBuilder.get(contest = contest, isFrozen = contest.isFrozen(dateTimeUtil.now()))
        val submissions =
            if (contest.isFrozen(dateTimeUtil.now())) {
                frozenSubmissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE).map { it.unfreeze() }
            } else {
                submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)
            }
        val clarifications = clarificationRepository.findPageByContestIdAndIsPublic(contest.id, null, Params.PAGE_SIZE)

        val dashboard =
            SpectatorDashboard(
                contest = contest,
                leaderboard = leaderboard,
                members = memberRepository.findAllByContestIdOrRoot(contest.id),
                problems = problemRepository.findAllByContestId(contest.id),
                submissions = submissions,
                announcements = announcementRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE),
                clarifications = clarifications,
            )

        return dashboard.toResponseDTO()
    }
}

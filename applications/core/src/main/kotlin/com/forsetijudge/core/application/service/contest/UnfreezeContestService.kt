package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.input.usecase.contest.UnfreezeContestUseCase
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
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
class UnfreezeContestService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val submissionRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val leaderboardCellCacheStore: LeaderboardCellCacheStore,
    private val autoFreezeQueueProducer: AutoFreezeQueueProducer,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : UnfreezeContestUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Unfreezes the contest with the given ID, allowing modifications and submissions to resume.
     *
     * @param command The command containing the contest ID to be unfrozen.
     * @return A ContestWithMembersAndProblemsResponseDTO containing the updated contest information.
     */
    @Transactional
    override fun execute(command: UnfreezeContestUseCase.Command): ContestWithMembersAndProblemsResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Unfreezing contest with id: ${command.contestId} by member with id: $contextMemberId")

        val contest =
            // Locked so verdicts saved while frozen are committed before the copy below reads them (see lockForShare)
            contestRepository.findByIdForUpdate(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN)
            .throwIfErrors()

        contest.requireVersion(command.version)

        if (!contest.isFrozen(dateTimeUtil.now())) {
            throw ForbiddenException("Contest with id ${command.contestId} is not frozen")
        }

        val currentFrozenAt = contest.frozenAt!!

        val submissionsUpdated =
            submissionRepository.findAllByContestAndUpdatedAtAfter(contestId = contest.id, updatedAt = currentFrozenAt)
        val frozenSubmissionsUpdated = submissionsUpdated.map { it.freeze() }
        frozenSubmissionRepository.saveAll(frozenSubmissionsUpdated)

        contest.frozenAt = null
        contestRepository.save(contest)
        autoFreezeQueueProducer.cancel(contestId = contest.id)
        leaderboardCellCacheStore.evictAll(contestId = contest.id, isFrozen = true)
        businessEventPublisher.publish(ContestEvent.Unfrozen(contestId = contest.id, frozenAt = currentFrozenAt))

        logger.info("Unfrozen contest with id: ${command.contestId} created")
        return contest.toWithMembersAndProblemsResponseDTO(
            members = memberRepository.findAllByContestId(contest.id),
            problems = problemRepository.findAllByContestId(contest.id),
        )
    }
}

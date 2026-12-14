package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.input.usecase.contest.FreezeContestUseCase
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class FreezeContestService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val autoFreezeQueueProducer: AutoFreezeQueueProducer,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : FreezeContestUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Freezes the contest with the given ID, preventing further modifications or submissions.
     *
     * @param command The command containing the contest ID to be frozen.
     * @return A ContestWithMembersAndProblemsResponseDTO containing the updated contest information.
     */
    @Transactional
    override fun execute(command: FreezeContestUseCase.Command): ContestWithMembersAndProblemsResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Freezing contest with id: ${command.contestId} by member with id: $contextMemberId")

        val contest =
            // Locked so verdicts being saved finish deciding their frozen copy before the freeze (see lockForShare)
            contestRepository.findByIdForUpdate(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN)
            .requireContestNotEnded(dateTimeUtil.now())
            .throwIfErrors()

        contest.requireVersion(command.version)

        if (contest.isFrozen(dateTimeUtil.now())) {
            throw ForbiddenException("Contest with id ${command.contestId} is already frozen")
        }

        contest.autoFreezeAt = null
        contest.frozenAt = dateTimeUtil.now()
        contestRepository.save(contest)
        autoFreezeQueueProducer.cancel(contestId = contest.id)
        businessEventPublisher.publish(ContestEvent.Frozen(contestId = contest.id))

        logger.info("Frozen contest with id: ${command.contestId}")
        return contest.toWithMembersAndProblemsResponseDTO(
            members = memberRepository.findAllByContestId(contest.id),
            problems = problemRepository.findAllByContestId(contest.id),
        )
    }
}

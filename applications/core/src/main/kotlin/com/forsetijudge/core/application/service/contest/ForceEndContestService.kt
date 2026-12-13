package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.input.usecase.contest.ForceEndContestUseCase
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ForceEndContestService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val autoFreezeQueueProducer: AutoFreezeQueueProducer,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : ForceEndContestUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Forces the end of a contest.
     *
     * @param command The command containing the contest ID to force end.
     * @return The updated Contest object after being forced to end.
     */
    @Transactional
    override fun execute(command: ForceEndContestUseCase.Command): ContestWithMembersAndProblemsResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Force ending contest with id: ${command.contestId} by member with id: $contextMemberId")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id: ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id: ${command.contestId} in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN)
            .requireContestActive(dateTimeUtil.now())
            .throwIfErrors()

        contest.requireVersion(command.version)

        contest.endAt = dateTimeUtil.now()
        contest.pausedAt = null
        contestRepository.save(contest)
        // An ended contest is never frozen by its schedule
        autoFreezeQueueProducer.cancel(contestId = contest.id)
        businessEventPublisher.publish(ContestEvent.Updated(contest.id, member.id))

        logger.info("Contest force ended successfully")
        return contest.toWithMembersAndProblemsResponseDTO(
            members = memberRepository.findAllByContestId(contest.id),
            problems = problemRepository.findAllByContestId(contest.id),
        )
    }
}

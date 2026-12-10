package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.input.usecase.contest.DeleteContestUseCase
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class DeleteContestService(
    private val memberRepository: MemberRepository,
    private val contestRepository: ContestRepository,
    private val autoFreezeQueueProducer: AutoFreezeQueueProducer,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : DeleteContestUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Deletes a contest with the provided command.
     *
     * @param command The command containing the contest ID to be deleted.
     */
    @Transactional
    override fun execute(command: DeleteContestUseCase.Command) {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Deleting contest with id: ${command.contestId} by member with id: $contextMemberId")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id = $contextMemberId")
        val member =
            memberRepository.findByIdAndContestIdOrContestIsNull(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id '$contextMemberId' in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberType(Member.Type.ROOT)
            .requireContestNotStarted(dateTimeUtil.now())
            .throwIfErrors()

        memberRepository.deleteAll(memberRepository.findAllByContestId(contest.id))
        contestRepository.delete(contest)
        // Otherwise the scheduled auto freeze would fire for a contest that no longer exists
        if (contest.autoFreezeAt != null) {
            autoFreezeQueueProducer.cancel(contest.id)
        }
        businessEventPublisher.publish(ContestEvent.Deleted(command.contestId))

        logger.info("Contest deleted successfully")
    }
}

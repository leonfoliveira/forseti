package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.input.usecase.contest.PauseContestUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class PauseContestService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : PauseContestUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Pauses an active contest. While paused, no submissions, clarifications or print requests can be created, and
     * the contest does not end even if its end time passes.
     *
     * @param command The command containing the contest ID to pause.
     * @return The updated contest.
     */
    @Transactional
    override fun execute(command: PauseContestUseCase.Command): ContestWithMembersAndProblemsResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()
        val now = dateTimeUtil.now()

        logger.info("Pausing contest with id: ${command.contestId} by member with id: $contextMemberId")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id: ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id: $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN)
            .requireContestActive(now)
            .requireContestNotPaused()
            .throwIfErrors()

        contest.requireVersion(command.version)

        contest.pausedAt = now
        contestRepository.save(contest)
        businessEventPublisher.publish(ContestEvent.Paused(contest.id))

        logger.info("Contest paused successfully")
        return contest.toWithMembersAndProblemsResponseDTO(
            members = memberRepository.findAllByContestId(contest.id),
            problems = problemRepository.findAllByContestId(contest.id),
        )
    }
}

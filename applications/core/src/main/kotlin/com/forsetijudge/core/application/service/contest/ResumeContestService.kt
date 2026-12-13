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
import com.forsetijudge.core.port.input.usecase.contest.ResumeContestUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ResumeContestService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : ResumeContestUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Resumes a paused contest. If its end time passed while it was paused, the contest ends now.
     *
     * @param command The command containing the contest ID to resume.
     * @return The updated contest.
     */
    @Transactional
    override fun execute(command: ResumeContestUseCase.Command): ContestWithMembersAndProblemsResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()
        val now = dateTimeUtil.now()

        logger.info("Resuming contest with id: ${command.contestId} by member with id: $contextMemberId")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id: ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id: $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN)
            .throwIfErrors()

        contest.requireVersion(command.version)

        if (!contest.isPaused()) {
            throw ForbiddenException("Contest with id ${command.contestId} is not paused")
        }

        contest.pausedAt = null
        // The end time passed during the pause: the contest ends at the moment it is resumed
        if (!contest.endAt.isAfter(now)) {
            contest.endAt = now
        }
        contestRepository.save(contest)
        businessEventPublisher.publish(ContestEvent.Resumed(contest.id))

        logger.info("Contest resumed successfully")
        return contest.toWithMembersAndProblemsResponseDTO(
            members = memberRepository.findAllByContestId(contest.id),
            problems = problemRepository.findAllByContestId(contest.id),
        )
    }
}

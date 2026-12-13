package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTOs
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ResubmitSubmissionsService(
    private val contestRepository: ContestRepository,
    private val submissionRepository: SubmissionRepository,
    private val executionRepository: ExecutionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val memberRepository: MemberRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : ResubmitSubmissionsUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Resubmits every submission of a contest that matches all the given filters, resetting their status and
     * sending them back to the autojudge.
     *
     * @param command The command containing the contest ID and the optional filters.
     * @return The resubmitted submissions with their code and executions.
     * @throws NotFoundException if the contest or the member is not found.
     * @throws ForbiddenException if the member is not a root or an admin, or the autojudge is disabled.
     */
    @Transactional
    override fun execute(command: ResubmitSubmissionsUseCase.Command): List<SubmissionWithCodeAndExecutionsResponseDTO> {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info(
            "Resubmitting submissions of contest with id: ${command.contestId} " +
                "(memberId=${command.memberId}, problemId=${command.problemId}, status=${command.status})",
        )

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

        if (!contest.isAutoJudgeEnabled()) {
            throw ForbiddenException("Auto-judge is disabled for contest with id: ${command.contestId}")
        }

        val submissions =
            submissionRepository.findAllByContestIdAndFilters(
                contestId = contest.id,
                memberId = command.memberId,
                problemId = command.problemId,
                status = command.status,
            )
        if (submissions.isEmpty()) {
            logger.info("No submissions match the filters")
            return emptyList()
        }

        submissions.forEach {
            it.status = Submission.Status.JUDGING
            it.answer = null
            it.recommendedAnswer = null
        }
        submissionRepository.saveAll(submissions)
        businessEventPublisher.publish(
            SubmissionEvent.BulkResubmitted(contestId = contest.id, submissionIds = submissions.map { it.id }),
        )

        // Waits for a concurrent freeze or unfreeze, so the frozen copy follows the committed freeze state
        contestRepository.lockForShare(contest)
        if (!contest.isFrozen(dateTimeUtil.now())) {
            frozenSubmissionRepository.saveAll(submissions.map { it.freeze() })
            // One event per leaderboard cell is enough, since the listener refreshes the whole cell
            submissions
                .distinctBy { it.member.id to it.problem.id }
                .forEach { businessEventPublisher.publish(FrozenSubmissionEvent.Updated(it.id)) }
        }

        logger.info("Resubmitted ${submissions.size} submissions")
        return submissions.toWithCodeAndExecutionResponseDTOs(
            executionRepository.findAllBySubmissionIdIn(submissions.map { it.id }),
        )
    }
}

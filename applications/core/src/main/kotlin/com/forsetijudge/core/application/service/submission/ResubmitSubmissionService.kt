package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTO
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionUseCase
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
class ResubmitSubmissionService(
    private val contestRepository: ContestRepository,
    private val submissionRepository: SubmissionRepository,
    private val executionRepository: ExecutionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val memberRepository: MemberRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : ResubmitSubmissionUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Resubmits a submission by its ID, resting its status and returning the updated details along with the code.
     *
     * @param command The command containing the submission ID to be rerun.
     * @return The result of the resubmission operation, including the submission details and code.
     */
    @Transactional
    override fun execute(command: ResubmitSubmissionUseCase.Command): SubmissionWithCodeAndExecutionsResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Resetting submission with id: ${command.submissionId}")

        val submission =
            submissionRepository.findByIdAndContestId(command.submissionId, command.contestId)
                ?: throw NotFoundException("Could not find submission with id: ${command.submissionId} in this contest")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id: ${command.contestId} in this contest")

        ContestAuthorizer(submission.contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN, Member.Type.JUDGE)
            .throwIfErrors()

        submission.status = Submission.Status.JUDGING
        submission.answer = null
        submission.recommendedAnswer = null

        submissionRepository.save(submission)
        businessEventPublisher.publish(SubmissionEvent.Resubmitted(submission.id))
        // Refreshes the live leaderboard cell and the dashboards before the autojudge answers
        businessEventPublisher.publish(SubmissionEvent.Updated(submission.id))
        // Waits for a concurrent freeze or unfreeze, so the frozen copy follows the committed freeze state
        contestRepository.lockForShare(submission.contest)
        if (!submission.contest.isFrozen(dateTimeUtil.now())) {
            frozenSubmissionRepository.save(submission.freeze())
            businessEventPublisher.publish(FrozenSubmissionEvent.Updated(submission.id))
        }

        logger.info("Submission reset successfully")
        return submission.toWithCodeAndExecutionResponseDTO(executionRepository.findAllBySubmissionId(submission.id))
    }
}

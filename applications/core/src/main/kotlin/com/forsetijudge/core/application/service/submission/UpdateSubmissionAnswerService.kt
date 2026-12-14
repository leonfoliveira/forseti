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
import com.forsetijudge.core.port.input.usecase.submission.UpdateSubmissionAnswerUseCase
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
class UpdateSubmissionAnswerService(
    private val contestRepository: ContestRepository,
    private val submissionRepository: SubmissionRepository,
    private val executionRepository: ExecutionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val memberRepository: MemberRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : UpdateSubmissionAnswerUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Updates the answer of an existing submission.
     *
     * @param command The command containing the submission ID and the new answer.
     * @return The updated submission with its code result.
     */
    @Transactional
    override fun execute(command: UpdateSubmissionAnswerUseCase.Command): SubmissionWithCodeAndExecutionsResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info(
            "Updating answer for submission with id: ${command.submissionId} to answer: ${command.answer}",
        )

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

        submission.requireVersion(command.version)

        submission.status = Submission.Status.JUDGED
        submission.answer = command.answer
        submission.recommendedAnswer = null

        submissionRepository.save(submission)
        businessEventPublisher.publish(SubmissionEvent.Updated(submission.id))
        // Waits for a concurrent freeze or unfreeze, so the frozen copy follows the committed freeze state
        contestRepository.lockForShare(submission.contest)
        if (!submission.contest.isFrozen(dateTimeUtil.now())) {
            frozenSubmissionRepository.save(submission.freeze())
            businessEventPublisher.publish(FrozenSubmissionEvent.Updated(submission.id))
        }

        logger.info("Submission answer updated successfully")
        return submission.toWithCodeAndExecutionResponseDTO(executionRepository.findAllBySubmissionId(submission.id))
    }
}

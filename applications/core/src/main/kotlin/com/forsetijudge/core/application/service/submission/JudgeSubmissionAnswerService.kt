package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.MetricsCollector
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.input.usecase.submission.JudgeSubmissionUseCase
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class JudgeSubmissionAnswerService(
    private val contestRepository: ContestRepository,
    private val submissionRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val executionRepository: ExecutionRepository,
    private val attachmentRepository: AttachmentRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val metricsCollector: MetricsCollector,
    private val dateTimeUtil: DateTimeUtil,
) : JudgeSubmissionUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Updates the answer of an existing submission.
     *
     * @param command The command containing the submission ID and the new answer.
     * @return The updated submission with its code result.
     */
    @Transactional
    override fun execute(command: JudgeSubmissionUseCase.Command) {
        logger.info(
            "Updating answer for submission with id: ${command.submissionId} to answer: ${command.answer}",
        )

        val submission =
            submissionRepository.findById(command.submissionId)
                ?: throw NotFoundException("Could not find submission with id: ${command.submissionId}")

        // Late, stale and duplicate results are expected (a judge answered first, a re-judge started a new attempt,
        // SQS delivered the message twice), so they are skipped and their message deleted instead of retried
        if (submission.status != Submission.Status.JUDGING) {
            logger.info("Submission with id: ${command.submissionId} is not in JUDGING status. Skipping late result.")
            return
        }

        if (submission.judgingId != command.judgingId) {
            logger.info(
                "Result of judging attempt ${command.judgingId} is not the current attempt ${submission.judgingId} " +
                    "of submission with id: ${command.submissionId}. Skipping stale result.",
            )
            return
        }

        if (command.outputId != null &&
            attachmentRepository.findByIdAndContestId(command.outputId, submission.contest.id) != null
        ) {
            logger.info("Result with output id: ${command.outputId} was already recorded. Skipping duplicate result.")
            return
        }

        if (submission.contest.isAutoJudgeRecommendation(command.answer)) {
            // The verdict waits for a judge to confirm it, so the submission stays JUDGING
            logger.info("Answer ${command.answer} is a recommendation for the judges")
            submission.recommendedAnswer = command.answer
        } else {
            submission.status = Submission.Status.JUDGED
            submission.answer = command.answer
            submission.recommendedAnswer = null
        }

        if (command.outputId != null) {
            createExecution(command, submission, command.outputId)
        }

        submissionRepository.save(submission)
        businessEventPublisher.publish(SubmissionEvent.Updated(submission.id))
        // Waits for a concurrent freeze or unfreeze, so the frozen copy follows the committed freeze state
        contestRepository.lockForShare(submission.contest)
        if (!submission.contest.isFrozen(dateTimeUtil.now())) {
            frozenSubmissionRepository.save(submission.freeze())
            businessEventPublisher.publish(FrozenSubmissionEvent.Updated(submission.id))
        }

        metricsCollector.incrementSubmissionsJudged(submission.contest.id, command.answer)

        logger.info("Submission answer updated successfully")
    }

    private fun createExecution(
        command: JudgeSubmissionUseCase.Command,
        submission: Submission,
        outputId: UUID,
    ) {
        logger.info("Creating execution for submission with id: ${command.submissionId}")

        val outputAttachment =
            Attachment(
                id = outputId,
                contest = submission.contest,
                filename = "output-${command.outputId}.zip",
                contentType = Params.ATTACHMENT_CONTEXT_EXECUTION_OUTPUT_CONTENT_TYPE,
                context = Attachment.Context.EXECUTION_OUTPUT,
                // Uploaded by the autojudge before the result is sent, so the uncommitted attachment cleanup keeps it
                isCommited = true,
                createdAt = dateTimeUtil.now(),
                updatedAt = dateTimeUtil.now(),
            )

        val execution =
            Execution(
                submission = submission,
                answer = command.answer,
                totalTestCases = command.totalTestCases,
                acceptedTestCases = command.approvedTestCases,
                maxCpuTimeMs = command.maxCpuTimeMs,
                maxClockTimeMs = command.maxClockTimeMs,
                maxPeakMemoryKb = command.maxPeakMemoryKb,
                output = outputAttachment,
                createdAt = dateTimeUtil.now(),
                updatedAt = dateTimeUtil.now(),
            )

        executionRepository.save(execution)
    }
}

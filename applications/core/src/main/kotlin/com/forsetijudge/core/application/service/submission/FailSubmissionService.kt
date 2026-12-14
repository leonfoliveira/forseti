package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.MetricsCollector
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.input.usecase.submission.FailSubmissionUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class FailSubmissionService(
    private val contestRepository: ContestRepository,
    private val submissionRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val metricsCollector: MetricsCollector,
    private val dateTimeUtil: DateTimeUtil,
) : FailSubmissionUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Marks a submission as failed.
     */
    @Transactional
    override fun execute(command: FailSubmissionUseCase.Command) {
        logger.info("Failing submission with id: ${command.submissionId}")

        val submission =
            submissionRepository.findById(command.submissionId)
                ?: throw NotFoundException("Could not find submission with id: ${command.submissionId} in this contest")

        if (submission.status != Submission.Status.JUDGING) {
            logger.info("Submission with id: ${submission.id} is not in judging status. Skipping failing submission.")
            return
        }

        if (submission.judgingId != command.judgingId) {
            logger.info(
                "Failure of judging attempt ${command.judgingId} is not the current attempt " +
                    "${submission.judgingId} of submission with id: ${submission.id}. Skipping failing submission.",
            )
            return
        }

        submission.status = Submission.Status.FAILED

        submissionRepository.save(submission)
        businessEventPublisher.publish(SubmissionEvent.Updated(submission.id))
        // Waits for a concurrent freeze or unfreeze, so the frozen copy follows the committed freeze state
        contestRepository.lockForShare(submission.contest)
        if (!submission.contest.isFrozen(dateTimeUtil.now())) {
            frozenSubmissionRepository.save(submission.freeze())
            businessEventPublisher.publish(FrozenSubmissionEvent.Updated(submission.id))
        }

        metricsCollector.incrementSubmissionsFailed(submission.contest.id)

        logger.info("Submission failed successfully")
    }
}

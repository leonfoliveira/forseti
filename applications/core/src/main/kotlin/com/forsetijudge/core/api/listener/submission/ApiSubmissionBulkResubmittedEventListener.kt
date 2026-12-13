package com.forsetijudge.core.api.listener.submission

import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Sends every submission re-judged in bulk to the dashboards as updated, as a single re-judge does, so they show it
 * as judging before the autojudge answers.
 */
@Component
@Suppress("unused")
class ApiSubmissionBulkResubmittedEventListener(
    private val submissionRepository: SubmissionRepository,
    private val executionRepository: ExecutionRepository,
    private val sseFanoutRedisMessageProducer: SSEFanoutRedisMessageProducer,
    private val dateTimeUtil: DateTimeUtil,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.BulkResubmitted) {
        logger.info("Handling bulk resubmission of ${event.submissionIds.size} submissions of contest with id: ${event.contestId}")

        val submissions = submissionRepository.findAllByIdIn(event.submissionIds)
        val executionsBySubmissionId =
            executionRepository.findAllBySubmissionIdIn(event.submissionIds).groupBy { it.submission.id }

        submissions.forEach { submission ->
            sseFanoutRedisMessageProducer.produceSubmissionUpdated(
                submission = submission,
                executions = executionsBySubmissionId[submission.id] ?: emptyList(),
                isFrozen = submission.contest.isFrozen(dateTimeUtil.now()),
            )
        }
    }
}

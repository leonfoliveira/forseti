package com.forsetijudge.core.api.listener.submission

import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

@Component
@Suppress("unused")
class ApiSubmissionUpdatedEventListener(
    private val submissionRepository: SubmissionRepository,
    private val executionRepository: ExecutionRepository,
    private val sseFanoutRedisMessageProducer: SSEFanoutRedisMessageProducer,
    private val dateTimeUtil: DateTimeUtil,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.Updated) {
        logger.info("Handling submission updated event for submission with id: ${event.submissionId}")

        val submission =
            submissionRepository.findById(event.submissionId)
                ?: throw NotFoundException("Could not find submission with id: ${event.submissionId}")
        sseFanoutRedisMessageProducer.produceSubmissionUpdated(
            submission = submission,
            executions = executionRepository.findAllBySubmissionId(submission.id),
            isFrozen = submission.contest.isFrozen(dateTimeUtil.now()),
        )
    }
}

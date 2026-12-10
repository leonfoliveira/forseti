package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.queue.SubmissionQueueProducer
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

@Component
@Suppress("unused")
class SubmissionBulkResubmittedEventListener(
    private val contestRepository: ContestRepository,
    private val submissionRepository: SubmissionRepository,
    private val submissionQueueProducer: SubmissionQueueProducer,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.BulkResubmitted) {
        logger.info("Handling bulk resubmission of ${event.submissionIds.size} submissions of contest with id: ${event.contestId}")

        val contest =
            contestRepository.findById(event.contestId)
                ?: throw NotFoundException("Could not find contest with id: ${event.contestId}")

        if (!contest.settings.isAutoJudgeEnabled) {
            logger.info("Auto-judge is disabled for contest with id: ${contest.id}. Skipping submission queue production.")
            return
        }

        val messages =
            submissionRepository.findAllByIdIn(event.submissionIds).map { submission ->
                SubmissionQueueProducer.Message(
                    contestId = contest.id,
                    submissionId = submission.id,
                    language = submission.language,
                    codeId = submission.code.id,
                    codeFilename = submission.code.filename,
                    timeLimitMs = submission.problem.timeLimitMs,
                    memoryLimitMb = submission.problem.memoryLimitMb,
                    testCasesId = submission.problem.testCases.id,
                    checkerType = submission.problem.checkerType,
                    floatTolerance = submission.problem.floatTolerance,
                    checkerId = submission.problem.checker?.id,
                    checkerFilename = submission.problem.checker?.filename,
                    checkerLanguage = submission.problem.checkerLanguage,
                )
            }
        submissionQueueProducer.produceAll(messages)
    }
}

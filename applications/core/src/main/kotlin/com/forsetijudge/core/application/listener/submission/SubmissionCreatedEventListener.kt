package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.queue.SubmissionQueueProducer
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

@Component
@Suppress("unused")
class SubmissionCreatedEventListener(
    private val submissionRepository: SubmissionRepository,
    private val leaderboardCellBuilder: LeaderboardCellBuilder,
    private val submissionQueueProducer: SubmissionQueueProducer,
    private val businessEventPublisher: BusinessEventPublisher,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.Created) {
        logger.info("Handling submission created event for submission with id: ${event.submissionId}")

        val submission =
            submissionRepository.findById(event.submissionId)
                ?: throw NotFoundException("Could not find submission with id: ${event.submissionId}")
        val contest = submission.contest

        if (contest.isAutoJudgeEnabled()) {
            submissionQueueProducer.produce(
                SubmissionQueueProducer.Message(
                    contestId = contest.id,
                    submissionId = submission.id,
                    judgingId = submission.judgingId,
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
                ),
            )
        } else {
            logger.info("Auto-judge is disabled for contest with id: ${contest.id}. Skipping submission queue production.")
        }

        val leaderboardCell =
            leaderboardCellBuilder.refresh(
                contest = submission.contest,
                member = submission.member,
                problem = submission.problem,
                isFrozen = false,
            )

        businessEventPublisher.publish(LeaderboardEvent.CellUpdated(submission.contest.id, leaderboardCell))
    }
}

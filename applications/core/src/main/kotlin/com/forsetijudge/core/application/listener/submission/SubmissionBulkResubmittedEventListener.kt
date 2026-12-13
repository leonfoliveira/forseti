package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.event.LeaderboardEvent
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
    private val leaderboardCellBuilder: LeaderboardCellBuilder,
    private val businessEventPublisher: BusinessEventPublisher,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.BulkResubmitted) {
        logger.info("Handling bulk resubmission of ${event.submissionIds.size} submissions of contest with id: ${event.contestId}")

        val contest =
            contestRepository.findById(event.contestId)
                ?: throw NotFoundException("Could not find contest with id: ${event.contestId}")
        val submissions = submissionRepository.findAllByIdIn(event.submissionIds)

        // The re-judged submissions are pending again, so their live cells change before the autojudge answers
        val cells =
            leaderboardCellBuilder.refreshBatch(
                contest = contest,
                pairs = submissions.map { it.member to it.problem }.distinctBy { (member, problem) -> member.id to problem.id },
                isFrozen = false,
            )
        cells.forEach { businessEventPublisher.publish(LeaderboardEvent.CellUpdated(contest.id, it)) }

        if (!contest.isAutoJudgeEnabled()) {
            logger.info("Auto-judge is disabled for contest with id: ${contest.id}. Skipping submission queue production.")
            return
        }

        val messages =
            submissions.map { submission ->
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
                )
            }
        submissionQueueProducer.produceAll(messages)
    }
}

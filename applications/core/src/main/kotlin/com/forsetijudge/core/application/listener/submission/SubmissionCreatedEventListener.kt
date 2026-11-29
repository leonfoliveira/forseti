package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.cache.LeaderboardCacheStore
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
    private val leaderboardCacheStore: LeaderboardCacheStore,
    private val submissionQueueProducer: SubmissionQueueProducer,
    private val businessEventPublisher: BusinessEventPublisher,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.Created) {
        logger.info("Handling submission created event for submission with id: ${event.submissionId}")

        val submission =
            submissionRepository.findByIdNullable(event.submissionId)
                ?: throw NotFoundException("Could not find submission with id: ${event.submissionId}")
        val contest = submission.contest

        if (contest.settings.isAutoJudgeEnabled) {
            submissionQueueProducer.produce(
                SubmissionQueueProducer.Message(
                    contestId = contest.id,
                    submissionId = submission.id,
                    language = submission.language,
                    codeId = submission.code.id,
                    codeFilename = submission.code.filename,
                    timeLimitMs = submission.problem.timeLimitMs,
                    memoryLimitMb = submission.problem.memoryLimitMb,
                    testCasesId = submission.problem.testCases.id,
                ),
            )
        } else {
            logger.info("Auto-judge is disabled for contest with id: ${contest.id}. Skipping submission queue production.")
        }

        val memberProblemSubmissions =
            submissionRepository.findAllByMemberIdAndProblemIdAndStatus(
                memberId = submission.member.id,
                problemId = submission.problem.id,
                status = Submission.Status.JUDGED,
            )

        val leaderboardCell =
            leaderboardCellBuilder.build(
                contest = submission.contest,
                member = submission.member,
                problem = submission.problem,
                submissions = memberProblemSubmissions,
            )

        leaderboardCacheStore.cacheCell(contestId = submission.contest.id, cell = leaderboardCell)
        businessEventPublisher.publish(LeaderboardEvent.CellUpdated(submission.contest.id, leaderboardCell))
    }
}

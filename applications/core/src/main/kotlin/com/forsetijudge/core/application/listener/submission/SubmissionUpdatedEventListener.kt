package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

@Component
@Suppress("unused")
class SubmissionUpdatedEventListener(
    private val submissionRepository: SubmissionRepository,
    private val leaderboardCellBuilder: LeaderboardCellBuilder,
    private val leaderboardCellCacheStore: LeaderboardCellCacheStore,
    private val businessEventPublisher: BusinessEventPublisher,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.Updated) {
        logger.info(
            "Handling submission updated event for submission id: ${event.submissionId}",
        )

        val submission =
            submissionRepository.findByIdNullable(event.submissionId)
                ?: throw NotFoundException("Submission with id ${event.submissionId} not found")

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

        leaderboardCellCacheStore.cache(contestId = submission.contest.id, cell = leaderboardCell, isFrozen = false)
        businessEventPublisher.publish(LeaderboardEvent.CellUpdated(submission.contest.id, leaderboardCell))
    }
}

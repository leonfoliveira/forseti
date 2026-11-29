package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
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

        val leaderboardCell =
            leaderboardCellBuilder.refresh(
                contest = submission.contest,
                member = submission.member,
                problem = submission.problem,
                isFrozen = false,
            )

        businessEventPublisher.publish(
            LeaderboardEvent.CellUpdated(
                submission.contest.id,
                leaderboardCell,
            ),
        )
    }
}

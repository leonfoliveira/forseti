package com.forsetijudge.core.application.listener.frozensubmission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.event.FrozenLeaderboardEvent
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

@Component
@Suppress("unused")
class FrozenSubmissionCreatedEventListener(
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val leaderboardCellBuilder: LeaderboardCellBuilder,
    private val businessEventPublisher: BusinessEventPublisher,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: FrozenSubmissionEvent.Created) {
        logger.info("Handling frozen submission created event for frozen submission with id: ${event.submissionId}")

        val submission =
            frozenSubmissionRepository.findByIdNullable(event.submissionId)
                ?: throw NotFoundException("Could not find frozen submission with id: ${event.submissionId}")

        val leaderboardCell =
            leaderboardCellBuilder.refresh(
                contest = submission.contest,
                member = submission.member,
                problem = submission.problem,
                isFrozen = true,
            )

        businessEventPublisher.publish(FrozenLeaderboardEvent.CellUpdated(submission.contest.id, leaderboardCell))
    }
}

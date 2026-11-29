package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class SubmissionUpdatedEventListenerTest {
    private val submissionRepository = mock<SubmissionRepository>()
    private val leaderboardCellBuilder = mock<LeaderboardCellBuilder>()
    private val leaderboardCellCacheStore = mock<LeaderboardCellCacheStore>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val submissionUpdatedEventListener =
        SubmissionUpdatedEventListener(
            submissionRepository = submissionRepository,
            leaderboardCellBuilder = leaderboardCellBuilder,
            leaderboardCellCacheStore = leaderboardCellCacheStore,
            businessEventPublisher = businessEventPublisher,
        )

    val event = SubmissionEvent.Updated(submissionId = IdGenerator.getUUID())

    @Test
    fun `should throw NotFoundException when submission is not found`() {
        whenever(submissionRepository.findByIdNullable(event.submissionId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            submissionUpdatedEventListener.handle(event)
        }

        verify(leaderboardCellCacheStore, never()).cache(any(), any(), any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `should cache leaderboard cell and publish event when submission is found`() {
        val submission = MockEntityFactory.submission()
        whenever(submissionRepository.findByIdNullable(event.submissionId)).thenReturn(submission)
        whenever(
            submissionRepository.findAllByMemberIdAndProblemIdAndStatus(
                memberId = submission.member.id,
                problemId = submission.problem.id,
                status = Submission.Status.JUDGED,
            ),
        ).thenReturn(listOf(submission))
        val leaderboardCell = MockModelFactory.leaderboardCell()
        whenever(
            leaderboardCellBuilder.build(
                contest = submission.contest,
                member = submission.member,
                problem = submission.problem,
                submissions = listOf(submission),
            ),
        ).thenReturn(leaderboardCell)

        submissionUpdatedEventListener.handle(event)

        verify(leaderboardCellCacheStore).cache(
            contestId = submission.contest.id,
            cell = leaderboardCell,
            isFrozen = false,
        )
        verify(businessEventPublisher).publish(LeaderboardEvent.CellUpdated(submission.contest.id, leaderboardCell))
    }
}

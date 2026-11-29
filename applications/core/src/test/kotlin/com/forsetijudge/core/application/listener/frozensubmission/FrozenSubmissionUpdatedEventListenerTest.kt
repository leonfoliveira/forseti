package com.forsetijudge.core.application.listener.frozensubmission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.FrozenLeaderboardEvent
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class FrozenSubmissionUpdatedEventListenerTest {
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val leaderboardCellBuilder = mock<LeaderboardCellBuilder>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val submissionUpdatedEventListener =
        FrozenSubmissionUpdatedEventListener(
            frozenSubmissionRepository,
            leaderboardCellBuilder,
            businessEventPublisher,
        )

    val event = FrozenSubmissionEvent.Updated(submissionId = IdGenerator.getUUID())

    @Test
    fun `should throw NotFoundException when submission is not found`() {
        whenever(frozenSubmissionRepository.findByIdNullable(event.submissionId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            submissionUpdatedEventListener.handle(event)
        }

        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `should cache leaderboard cell and publish event when submission is found`() {
        val submission = MockEntityFactory.submission().freeze()
        whenever(frozenSubmissionRepository.findByIdNullable(event.submissionId)).thenReturn(submission)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(
                memberId = submission.member.id,
                problemId = submission.problem.id,
            ),
        ).thenReturn(listOf(submission))
        val leaderboardCell = MockModelFactory.leaderboardCell()
        whenever(
            leaderboardCellBuilder.refresh(
                contest = submission.contest,
                member = submission.member,
                problem = submission.problem,
                true,
            ),
        ).thenReturn(leaderboardCell)

        submissionUpdatedEventListener.handle(event)

        verify(businessEventPublisher).publish(
            FrozenLeaderboardEvent.CellUpdated(
                submission.contest.id,
                leaderboardCell,
            ),
        )
    }
}

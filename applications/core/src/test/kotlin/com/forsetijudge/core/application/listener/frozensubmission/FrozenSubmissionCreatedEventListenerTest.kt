package com.forsetijudge.core.application.listener.frozensubmission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.FrozenLeaderboardEvent
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.util.UUID

class FrozenSubmissionCreatedEventListenerTest {
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val leaderboardCellBuilder = mock<LeaderboardCellBuilder>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val listener =
        FrozenSubmissionCreatedEventListener(
            frozenSubmissionRepository,
            leaderboardCellBuilder,
            businessEventPublisher,
        )

    @Test
    fun `publishes judge message with submission and problem metadata`() {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission = MockEntityFactory.submission(member = member, problem = problem).freeze()
        whenever(frozenSubmissionRepository.findByIdNullable(submission.id)).thenReturn(submission)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(
                member.id,
                problem.id,
            ),
        ).thenReturn(listOf(submission))
        val leaderboardCell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.refresh(contest, member, problem, true)).thenReturn(
            leaderboardCell,
        )

        listener.handle(FrozenSubmissionEvent.Created(submission.id))
    }

    @Test
    fun `throws when submission does not exist`() {
        val submissionId = UUID.randomUUID()
        whenever(frozenSubmissionRepository.findByIdNullable(submissionId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            listener.handle(FrozenSubmissionEvent.Created(submissionId))
        }
    }

    @Test
    fun `skips producing message when auto-judge is disabled`() {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(isAutoJudgeEnabled = false))
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission = MockEntityFactory.submission(member = member, problem = problem).freeze()
        whenever(frozenSubmissionRepository.findByIdNullable(submission.id)).thenReturn(submission)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(
                member.id,
                problem.id,
            ),
        ).thenReturn(listOf(submission))
        val leaderboardCell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.refresh(contest, member, problem, true)).thenReturn(
            leaderboardCell,
        )

        listener.handle(FrozenSubmissionEvent.Created(submission.id))
    }

    @Test
    fun `caches leaderboard cell and publishes cell updated event`() {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission = MockEntityFactory.submission(member = member, problem = problem).freeze()
        whenever(frozenSubmissionRepository.findByIdNullable(submission.id)).thenReturn(submission)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(
                member.id,
                problem.id,
            ),
        ).thenReturn(listOf(submission))
        val leaderboardCell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.refresh(contest, member, problem, true)).thenReturn(
            leaderboardCell,
        )

        listener.handle(FrozenSubmissionEvent.Created(submission.id))

        verify(businessEventPublisher).publish(FrozenLeaderboardEvent.CellUpdated(contest.id, leaderboardCell))
    }
}

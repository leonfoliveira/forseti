package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.queue.SubmissionQueueProducer
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.util.UUID

class SubmissionBulkResubmittedEventListenerTest {
    private val contests = mock<ContestRepository>()
    private val submissions = mock<SubmissionRepository>()
    private val producer = mock<SubmissionQueueProducer>()
    private val leaderboardCellBuilder = mock<LeaderboardCellBuilder>()
    private val events = mock<BusinessEventPublisher>()
    private val listener = SubmissionBulkResubmittedEventListener(contests, submissions, producer, leaderboardCellBuilder, events)

    @Test
    fun `refreshes each live leaderboard cell of the resubmitted submissions once`() {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val first = MockEntityFactory.submission(member = member, problem = problem)
        val second = MockEntityFactory.submission(member = member, problem = problem)
        val ids = listOf(first.id, second.id)
        val cell = MockModelFactory.leaderboardCell(memberId = member.id, problemId = problem.id)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(submissions.findAllByIdIn(ids)).thenReturn(listOf(first, second))
        whenever(leaderboardCellBuilder.refreshBatch(contest, listOf(member to problem), false)).thenReturn(listOf(cell))

        listener.handle(SubmissionEvent.BulkResubmitted(contest.id, ids))

        verify(leaderboardCellBuilder).refreshBatch(contest, listOf(member to problem), false)
        verify(events).publish(LeaderboardEvent.CellUpdated(contest.id, cell))
    }

    @Test
    fun `queues every resubmitted submission for judging in one call`() {
        val contest = MockEntityFactory.contest()
        val tokens = MockEntityFactory.problem(contest = contest)
        val float =
            MockEntityFactory.problem(contest = contest, checkerType = Problem.CheckerType.FLOAT, floatTolerance = 1e-6)
        val first = MockEntityFactory.submission(member = MockEntityFactory.member(contest = contest), problem = tokens)
        val second = MockEntityFactory.submission(member = MockEntityFactory.member(contest = contest), problem = float)
        val ids = listOf(first.id, second.id)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(submissions.findAllByIdIn(ids)).thenReturn(listOf(first, second))

        listener.handle(SubmissionEvent.BulkResubmitted(contest.id, ids))

        verify(producer).produceAll(
            listOf(
                SubmissionQueueProducer.Message(
                    contest.id,
                    first.id,
                    first.judgingId,
                    first.language,
                    first.code.id,
                    first.code.filename,
                    tokens.timeLimitMs,
                    tokens.memoryLimitMb,
                    tokens.testCases.id,
                    tokens.checkerType,
                    tokens.floatTolerance,
                    null,
                    null,
                    null,
                ),
                SubmissionQueueProducer.Message(
                    contest.id,
                    second.id,
                    second.judgingId,
                    second.language,
                    second.code.id,
                    second.code.filename,
                    float.timeLimitMs,
                    float.memoryLimitMb,
                    float.testCases.id,
                    Problem.CheckerType.FLOAT,
                    1e-6,
                    null,
                    null,
                    null,
                ),
            ),
        )
    }

    @Test
    fun `throws when the contest is missing`() {
        val contestId = UUID.randomUUID()
        whenever(contests.findById(contestId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            listener.handle(SubmissionEvent.BulkResubmitted(contestId, listOf(UUID.randomUUID())))
        }
        verify(producer, never()).produceAll(any())
    }

    @Test
    fun `skips producing messages when auto-judge is disabled`() {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(autoJudgeMode = Contest.AutoJudgeMode.DISABLED))
        whenever(contests.findById(contest.id)).thenReturn(contest)

        listener.handle(SubmissionEvent.BulkResubmitted(contest.id, listOf(UUID.randomUUID())))

        verify(producer, never()).produceAll(any())
    }
}

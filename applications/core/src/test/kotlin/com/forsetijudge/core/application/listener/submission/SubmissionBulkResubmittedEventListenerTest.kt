package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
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
    private val listener = SubmissionBulkResubmittedEventListener(contests, submissions, producer)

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

        verify(submissions, never()).findAllByIdIn(any())
        verify(producer, never()).produceAll(any())
    }
}

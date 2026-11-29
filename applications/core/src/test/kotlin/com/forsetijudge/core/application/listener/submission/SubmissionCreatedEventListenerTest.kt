package com.forsetijudge.core.application.listener.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardCellBuilder
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.port.output.queue.SubmissionQueueProducer
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class SubmissionCreatedEventListenerTest {
    private val submissionRepository = mock<SubmissionRepository>()
    private val leaderboardCellBuilder = mock<LeaderboardCellBuilder>()
    private val leaderboardCellCacheStore = mock<LeaderboardCellCacheStore>()
    private val submissionQueueProducer = mock<SubmissionQueueProducer>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val listener =
        SubmissionCreatedEventListener(
            submissionRepository,
            leaderboardCellBuilder,
            leaderboardCellCacheStore,
            submissionQueueProducer,
            businessEventPublisher,
        )

    @Test
    fun `publishes judge message with submission and problem metadata`() {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission = MockEntityFactory.submission(member = member, problem = problem)
        whenever(submissionRepository.findByIdNullable(submission.id)).thenReturn(submission)
        whenever(
            submissionRepository.findAllByMemberIdAndProblemIdAndStatus(
                member.id,
                problem.id,
                Submission.Status.JUDGED,
            ),
        ).thenReturn(listOf(submission))
        val leaderboardCell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.build(contest, member, problem, listOf(submission))).thenReturn(
            leaderboardCell,
        )

        listener.handle(SubmissionEvent.Created(submission.id))

        verify(submissionQueueProducer).produce(
            SubmissionQueueProducer.Message(
                contestId = contest.id,
                submissionId = submission.id,
                language = submission.language,
                codeId = submission.code.id,
                codeFilename = submission.code.filename,
                timeLimitMs = problem.timeLimitMs,
                memoryLimitMb = problem.memoryLimitMb,
                testCasesId = problem.testCases.id,
            ),
        )
    }

    @Test
    fun `throws when submission does not exist`() {
        val submissionId = UUID.randomUUID()
        whenever(submissionRepository.findByIdNullable(submissionId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            listener.handle(SubmissionEvent.Created(submissionId))
        }

        verify(submissionQueueProducer, never()).produce(any())
    }

    @Test
    fun `skips producing message when auto-judge is disabled`() {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(isAutoJudgeEnabled = false))
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission = MockEntityFactory.submission(member = member, problem = problem)
        whenever(submissionRepository.findByIdNullable(submission.id)).thenReturn(submission)
        whenever(
            submissionRepository.findAllByMemberIdAndProblemIdAndStatus(
                member.id,
                problem.id,
                Submission.Status.JUDGED,
            ),
        ).thenReturn(listOf(submission))
        val leaderboardCell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.build(contest, member, problem, listOf(submission))).thenReturn(
            leaderboardCell,
        )

        listener.handle(SubmissionEvent.Created(submission.id))

        verify(submissionQueueProducer, never()).produce(any())
    }

    @Test
    fun `caches leaderboard cell and publishes cell updated event`() {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission = MockEntityFactory.submission(member = member, problem = problem)
        whenever(submissionRepository.findByIdNullable(submission.id)).thenReturn(submission)
        whenever(
            submissionRepository.findAllByMemberIdAndProblemIdAndStatus(
                member.id,
                problem.id,
                Submission.Status.JUDGED,
            ),
        ).thenReturn(listOf(submission))
        val leaderboardCell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.build(contest, member, problem, listOf(submission))).thenReturn(
            leaderboardCell,
        )

        listener.handle(SubmissionEvent.Created(submission.id))

        verify(leaderboardCellCacheStore).cache(contestId = contest.id, cell = leaderboardCell, isFrozen = false)
        verify(businessEventPublisher).publish(LeaderboardEvent.CellUpdated(contest.id, leaderboardCell))
    }
}

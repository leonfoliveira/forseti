package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import java.time.Duration
import java.time.OffsetDateTime
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.assertNotNull
import org.junit.jupiter.api.assertNull
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class LeaderboardCellBuilderTest {
    private val submissionRepository = mock<SubmissionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val leaderboardCellCacheStore = mock<LeaderboardCellCacheStore>()
    private val leaderboardCellBuilder =
        LeaderboardCellBuilder(
            submissionRepository,
            frozenSubmissionRepository,
            leaderboardCellCacheStore,
        )

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should retrieve cached cell if available`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member()
        val problem = MockEntityFactory.problem()
        val cachedCell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellCacheStore.get(contest.id, member.id, problem.id, isFrozen)).thenReturn(cachedCell)
        val cell = leaderboardCellBuilder.get(contest, member, problem, isFrozen)

        assertEquals(cachedCell, cell)
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should build cell if cached cell is not available`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member()
        val problem = MockEntityFactory.problem()
        whenever(leaderboardCellCacheStore.get(contest.id, member.id, problem.id, isFrozen)).thenReturn(null)
        val submissions = emptyList<Submission>()
        whenever(submissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(submissions)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id),
        ).thenReturn(submissions.map { it.freeze() })

        val cell = leaderboardCellBuilder.get(contest, member, problem, isFrozen)

        verify(leaderboardCellCacheStore).cache(contest.id, cell, isFrozen)
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should build cell for problems with no submissions`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member()
        val problem = MockEntityFactory.problem()
        val submissions = emptyList<Submission>()
        whenever(submissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(submissions)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id),
        ).thenReturn(submissions.map { it.freeze() })

        val cell = leaderboardCellBuilder.refresh(contest, member, problem, isFrozen)

        assertEquals(member.id, cell.memberId)
        assertEquals(problem.id, cell.problemId)
        assertEquals(problem.letter, cell.problemLetter)
        assertEquals(problem.color, cell.problemColor)
        assertFalse(cell.isAccepted)
        assertNull(cell.acceptedAt)
        assertEquals(0, cell.wrongSubmissions)
        assertEquals(0, cell.penalty)
        verify(leaderboardCellCacheStore).cache(contest.id, cell, isFrozen)
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should build cell for problems with only pending submissions`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member()
        val problem = MockEntityFactory.problem()
        val submissions =
            listOf(
                MockEntityFactory.submission(status = Submission.Status.JUDGING),
            )
        whenever(submissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(submissions)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id),
        ).thenReturn(submissions.map { it.freeze() })

        val cell = leaderboardCellBuilder.refresh(contest, member, problem, isFrozen)

        assertEquals(member.id, cell.memberId)
        assertEquals(problem.id, cell.problemId)
        assertEquals(problem.letter, cell.problemLetter)
        assertEquals(problem.color, cell.problemColor)
        assertFalse(cell.isAccepted)
        assertNull(cell.acceptedAt)
        assertEquals(0, cell.wrongSubmissions)
        assertEquals(0, cell.penalty)
        assertEquals(1, cell.judgingSubmissions)
        verify(leaderboardCellCacheStore).cache(contest.id, cell, isFrozen)
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should build cell for problems with only wrong submissions`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member()
        val problem = MockEntityFactory.problem()
        val submissions =
            listOf(
                MockEntityFactory.submission(answer = Submission.Answer.WRONG_ANSWER),
                MockEntityFactory.submission(answer = Submission.Answer.TIME_LIMIT_EXCEEDED),
                MockEntityFactory.submission(status = Submission.Status.JUDGING),
            )
        whenever(submissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(submissions)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id),
        ).thenReturn(submissions.map { it.freeze() })

        val cell = leaderboardCellBuilder.refresh(contest, member, problem, isFrozen)

        assertEquals(member.id, cell.memberId)
        assertEquals(problem.id, cell.problemId)
        assertEquals(problem.letter, cell.problemLetter)
        assertEquals(problem.color, cell.problemColor)
        assertFalse(cell.isAccepted)
        assertNull(cell.acceptedAt)
        assertEquals(2, cell.wrongSubmissions)
        assertEquals(0, cell.penalty)
        assertEquals(1, cell.judgingSubmissions)
        verify(leaderboardCellCacheStore).cache(contest.id, cell, isFrozen)
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should build cell for problems with only accepted submissions`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member()
        val problem = MockEntityFactory.problem()
        val submissions =
            listOf(
                MockEntityFactory.submission(answer = Submission.Answer.ACCEPTED),
                MockEntityFactory.submission(answer = Submission.Answer.ACCEPTED),
                MockEntityFactory.submission(
                    status = Submission.Status.JUDGING,
                    createdAt = OffsetDateTime.now().plusHours(1),
                ),
            )
        whenever(submissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(submissions)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id),
        ).thenReturn(submissions.map { it.freeze() })

        val cell = leaderboardCellBuilder.refresh(contest, member, problem, isFrozen)

        assertEquals(member.id, cell.memberId)
        assertEquals(problem.id, cell.problemId)
        assertEquals(problem.letter, cell.problemLetter)
        assertEquals(problem.color, cell.problemColor)
        assertTrue(cell.isAccepted)
        assertNotNull(submissions.first().createdAt)
        assertEquals(0, cell.wrongSubmissions)
        assertEquals(Duration.between(contest.startAt, submissions.first().createdAt).toMinutes().toInt(), cell.penalty)
        assertEquals(0, cell.judgingSubmissions)
        verify(leaderboardCellCacheStore).cache(contest.id, cell, isFrozen)
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should build cell for problems with wrong submissions before accepted submission`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member()
        val problem = MockEntityFactory.problem()
        val submissions =
            listOf(
                MockEntityFactory.submission(
                    answer = Submission.Answer.WRONG_ANSWER,
                    createdAt = OffsetDateTime.now().minusHours(2),
                ),
                MockEntityFactory.submission(
                    answer = Submission.Answer.TIME_LIMIT_EXCEEDED,
                    createdAt = OffsetDateTime.now().minusHours(1),
                ),
                MockEntityFactory.submission(answer = Submission.Answer.ACCEPTED),
                MockEntityFactory.submission(
                    status = Submission.Status.JUDGING,
                    createdAt = OffsetDateTime.now().plusHours(1),
                ),
            )
        whenever(submissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(submissions)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id),
        ).thenReturn(submissions.map { it.freeze() })

        val cell = leaderboardCellBuilder.refresh(contest, member, problem, isFrozen)

        assertEquals(member.id, cell.memberId)
        assertEquals(problem.id, cell.problemId)
        assertEquals(problem.letter, cell.problemLetter)
        assertEquals(problem.color, cell.problemColor)
        assertTrue(cell.isAccepted)
        assertNotNull(submissions[2].createdAt)
        assertEquals(2, cell.wrongSubmissions)
        assertEquals(40 + Duration.between(contest.startAt, submissions[2].createdAt).toMinutes().toInt(), cell.penalty)
        assertEquals(0, cell.judgingSubmissions)
        verify(leaderboardCellCacheStore).cache(contest.id, cell, isFrozen)
    }
}

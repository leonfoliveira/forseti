package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertNull
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.verifyNoInteractions
import org.mockito.kotlin.whenever
import java.time.Duration
import java.time.OffsetDateTime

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

    private val contest = MockEntityFactory.contest()
    private val member = MockEntityFactory.member()
    private val problem = MockEntityFactory.problem()

    private fun stubSubmissions(submissions: List<Submission>) {
        whenever(submissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(submissions)
        whenever(
            frozenSubmissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id),
        ).thenReturn(submissions.map { it.freeze() })
    }

    private fun stubBatchSubmissions(
        pairs: List<Pair<Member, Problem>>,
        submissions: List<Submission>,
    ) {
        val ids = pairs.map { (member, problem) -> member.id to problem.id }
        whenever(submissionRepository.findAllByMemberIdAndProblemIdIn(ids)).thenReturn(submissions)
        whenever(frozenSubmissionRepository.findAllByMemberIdAndProblemIdIn(ids)).thenReturn(submissions.map { it.freeze() })
    }

    private fun assertIdentity(
        cell: Leaderboard.Cell,
        member: Member = this.member,
        problem: Problem = this.problem,
    ) {
        assertEquals(member.id, cell.memberId)
        assertEquals(problem.id, cell.problemId)
        assertEquals(problem.letter, cell.problemLetter)
        assertEquals(problem.color, cell.problemColor)
    }

    private fun minutesSinceStart(submission: Submission) = Duration.between(contest.startAt, submission.createdAt).toMinutes().toInt()

    @Nested
    inner class Get {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should retrieve cached cell if available`(isFrozen: Boolean) {
            val cachedCell = MockModelFactory.leaderboardCell()
            whenever(leaderboardCellCacheStore.get(contest.id, member.id, problem.id, isFrozen)).thenReturn(cachedCell)

            val cell = leaderboardCellBuilder.get(contest, member, problem, isFrozen)

            assertEquals(cachedCell, cell)
            verifyNoInteractions(submissionRepository, frozenSubmissionRepository)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build cell if cached cell is not available`(isFrozen: Boolean) {
            whenever(leaderboardCellCacheStore.get(contest.id, member.id, problem.id, isFrozen)).thenReturn(null)
            stubSubmissions(emptyList())

            val cell = leaderboardCellBuilder.get(contest, member, problem, isFrozen)

            verify(leaderboardCellCacheStore).cache(contest.id, cell, isFrozen)
        }
    }

    @Nested
    inner class GetAll {
        private val problem2 = MockEntityFactory.problem()
        private val pairs = listOf(member to problem, member to problem2)

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should retrieve only cached cells if all pairs are cached`(isFrozen: Boolean) {
            val cachedCells =
                pairs.map { (member, problem) ->
                    MockModelFactory.leaderboardCell(memberId = member.id, problemId = problem.id)
                }
            whenever(leaderboardCellCacheStore.getAll(contest.id, isFrozen)).thenReturn(cachedCells)

            val cells = leaderboardCellBuilder.getAll(contest, pairs, isFrozen)

            assertEquals(cachedCells, cells)
            verifyNoInteractions(submissionRepository, frozenSubmissionRepository)
            verify(leaderboardCellCacheStore, never()).cacheAll(any(), any(), any())
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should leave out cached cells of pairs that were not requested`(isFrozen: Boolean) {
            val requestedCells =
                pairs.map { (member, problem) ->
                    MockModelFactory.leaderboardCell(memberId = member.id, problemId = problem.id)
                }
            // A deleted problem and a removed member whose cells are still cached
            val deletedProblemCell =
                MockModelFactory.leaderboardCell(memberId = member.id, problemId = MockEntityFactory.problem().id, isAccepted = true)
            val removedMemberCell = MockModelFactory.leaderboardCell(memberId = MockEntityFactory.member().id, problemId = problem.id)
            whenever(leaderboardCellCacheStore.getAll(contest.id, isFrozen))
                .thenReturn(requestedCells + deletedProblemCell + removedMemberCell)

            val cells = leaderboardCellBuilder.getAll(contest, pairs, isFrozen)

            assertEquals(requestedCells, cells)
            verifyNoInteractions(submissionRepository, frozenSubmissionRepository)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build only missing cells and merge them with cached ones`(isFrozen: Boolean) {
            val cachedCell = MockModelFactory.leaderboardCell(memberId = member.id, problemId = problem.id)
            whenever(leaderboardCellCacheStore.getAll(contest.id, isFrozen)).thenReturn(listOf(cachedCell))
            stubBatchSubmissions(listOf(member to problem2), emptyList())

            val cells = leaderboardCellBuilder.getAll(contest, pairs, isFrozen)

            assertEquals(2, cells.size)
            assertEquals(cachedCell, cells[0])
            assertIdentity(cells[1], problem = problem2)
            verify(leaderboardCellCacheStore).cacheAll(contest.id, listOf(cells[1]), isFrozen)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build all cells if none is cached`(isFrozen: Boolean) {
            whenever(leaderboardCellCacheStore.getAll(contest.id, isFrozen)).thenReturn(emptyList())
            stubBatchSubmissions(pairs, emptyList())

            val cells = leaderboardCellBuilder.getAll(contest, pairs, isFrozen)

            assertEquals(2, cells.size)
            assertIdentity(cells[0])
            assertIdentity(cells[1], problem = problem2)
            verify(leaderboardCellCacheStore).cacheAll(contest.id, cells, isFrozen)
        }
    }

    @Nested
    inner class Refresh {
        private fun refresh(
            submissions: List<Submission>,
            isFrozen: Boolean,
        ): Leaderboard.Cell {
            stubSubmissions(submissions)
            val cell = leaderboardCellBuilder.refresh(contest, member, problem, isFrozen)
            assertIdentity(cell)
            verify(leaderboardCellCacheStore).cache(contest.id, cell, isFrozen)
            return cell
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should read the frozen snapshot only while frozen`(isFrozen: Boolean) {
            val accepted = MockEntityFactory.submission(answer = Submission.Answer.ACCEPTED)
            whenever(submissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(listOf(accepted))
            whenever(frozenSubmissionRepository.findAllByMemberIdAndProblemId(member.id, problem.id)).thenReturn(emptyList())

            val cell = leaderboardCellBuilder.refresh(contest, member, problem, isFrozen)

            assertEquals(!isFrozen, cell.isAccepted)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build cell for problems with no submissions`(isFrozen: Boolean) {
            val cell = refresh(emptyList(), isFrozen)

            assertFalse(cell.isAccepted)
            assertNull(cell.acceptedAt)
            assertEquals(0, cell.wrongSubmissions)
            assertEquals(0, cell.penalty)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build cell for problems with only pending submissions`(isFrozen: Boolean) {
            val cell = refresh(listOf(MockEntityFactory.submission(status = Submission.Status.JUDGING)), isFrozen)

            assertFalse(cell.isAccepted)
            assertNull(cell.acceptedAt)
            assertEquals(0, cell.wrongSubmissions)
            assertEquals(0, cell.penalty)
            assertEquals(1, cell.judgingSubmissions)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build cell for problems with only wrong submissions`(isFrozen: Boolean) {
            val cell =
                refresh(
                    listOf(
                        MockEntityFactory.submission(answer = Submission.Answer.WRONG_ANSWER),
                        MockEntityFactory.submission(answer = Submission.Answer.TIME_LIMIT_EXCEEDED),
                        MockEntityFactory.submission(status = Submission.Status.JUDGING),
                    ),
                    isFrozen,
                )

            assertFalse(cell.isAccepted)
            assertNull(cell.acceptedAt)
            assertEquals(2, cell.wrongSubmissions)
            assertEquals(0, cell.penalty)
            assertEquals(1, cell.judgingSubmissions)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build cell for problems with only accepted submissions`(isFrozen: Boolean) {
            val submissions =
                listOf(
                    MockEntityFactory.submission(answer = Submission.Answer.ACCEPTED),
                    MockEntityFactory.submission(answer = Submission.Answer.ACCEPTED),
                    MockEntityFactory.submission(
                        status = Submission.Status.JUDGING,
                        createdAt = OffsetDateTime.now().plusHours(1),
                    ),
                )

            val cell = refresh(submissions, isFrozen)

            assertTrue(cell.isAccepted)
            assertEquals(0, cell.wrongSubmissions)
            assertEquals(minutesSinceStart(submissions.first()), cell.penalty)
            assertEquals(0, cell.judgingSubmissions)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build cell for problems with wrong submissions before accepted submission`(isFrozen: Boolean) {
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

            val cell = refresh(submissions, isFrozen)

            assertTrue(cell.isAccepted)
            assertEquals(2, cell.wrongSubmissions)
            assertEquals(40 + minutesSinceStart(submissions[2]), cell.penalty)
            assertEquals(0, cell.judgingSubmissions)
        }
    }

    /**
     * Scoring rules at exact instants, with a contest starting at a fixed time.
     */
    @Nested
    inner class ScoringBoundaries {
        private val startAt = OffsetDateTime.parse("2026-01-01T10:00:00Z")
        private val fixedContest = MockEntityFactory.contest(startAt = startAt, endAt = startAt.plusHours(5))

        private fun cellOf(vararg submissions: Submission): Leaderboard.Cell {
            stubSubmissions(submissions.toList())
            return leaderboardCellBuilder.refresh(fixedContest, member, problem, isFrozen = false)
        }

        private fun at(
            offset: Duration,
            answer: Submission.Answer,
        ) = MockEntityFactory.submission(createdAt = startAt.plus(offset), answer = answer)

        @ParameterizedTest
        @ValueSource(strings = ["PT0S", "PT59.999S"])
        fun `counts no acceptance minutes within the first minute`(offset: String) {
            val cell = cellOf(at(Duration.parse(offset), Submission.Answer.ACCEPTED))

            assertEquals(0, cell.penalty)
        }

        @ParameterizedTest
        @ValueSource(strings = ["PT1M", "PT1M59.999S"])
        fun `truncates acceptance time to whole minutes`(offset: String) {
            val cell = cellOf(at(Duration.parse(offset), Submission.Answer.ACCEPTED))

            assertEquals(1, cell.penalty)
        }

        @Test
        fun `adds twenty minutes for each rejected submission before the acceptance`() {
            val cell =
                cellOf(
                    at(Duration.ofMinutes(10), Submission.Answer.WRONG_ANSWER),
                    at(Duration.ofMinutes(20), Submission.Answer.TIME_LIMIT_EXCEEDED),
                    at(Duration.ofMinutes(30), Submission.Answer.ACCEPTED),
                )

            assertEquals(2, cell.wrongSubmissions)
            assertEquals(30 + 2 * 20, cell.penalty)
            assertEquals(startAt.plusMinutes(30), cell.acceptedAt)
        }

        @Test
        fun `ignores submissions after the first acceptance`() {
            val cell =
                cellOf(
                    at(Duration.ofMinutes(30), Submission.Answer.ACCEPTED),
                    at(Duration.ofMinutes(40), Submission.Answer.WRONG_ANSWER),
                    at(Duration.ofMinutes(50), Submission.Answer.ACCEPTED),
                )

            assertEquals(0, cell.wrongSubmissions)
            assertEquals(30, cell.penalty)
            assertEquals(startAt.plusMinutes(30), cell.acceptedAt)
        }

        @Test
        fun `orders submissions by creation time regardless of their order`() {
            val cell =
                cellOf(
                    at(Duration.ofMinutes(30), Submission.Answer.ACCEPTED),
                    at(Duration.ofMinutes(10), Submission.Answer.WRONG_ANSWER),
                )

            assertEquals(1, cell.wrongSubmissions)
            assertEquals(30 + 20, cell.penalty)
        }

        @Test
        fun `does not penalize compilation errors before the acceptance`() {
            val cell =
                cellOf(
                    at(Duration.ofMinutes(5), Submission.Answer.COMPILATION_ERROR),
                    at(Duration.ofMinutes(10), Submission.Answer.WRONG_ANSWER),
                    at(Duration.ofMinutes(15), Submission.Answer.COMPILATION_ERROR),
                    at(Duration.ofMinutes(30), Submission.Answer.ACCEPTED),
                )

            assertEquals(1, cell.wrongSubmissions)
            assertEquals(30 + 20, cell.penalty)
        }

        @Test
        fun `does not penalize submissions the autojudge failed to judge`() {
            val failed =
                MockEntityFactory.submission(
                    createdAt = startAt.plusMinutes(5),
                    status = Submission.Status.FAILED,
                    answer = null,
                )
            val cell =
                cellOf(
                    failed,
                    at(Duration.ofMinutes(10), Submission.Answer.WRONG_ANSWER),
                    at(Duration.ofMinutes(30), Submission.Answer.ACCEPTED),
                )

            assertEquals(1, cell.wrongSubmissions)
            assertEquals(0, cell.judgingSubmissions)
            assertEquals(30 + 20, cell.penalty)
        }

        @Test
        fun `does not count compilation errors of unsolved problems as attempts`() {
            val cell =
                cellOf(
                    at(Duration.ofMinutes(5), Submission.Answer.COMPILATION_ERROR),
                    at(Duration.ofMinutes(10), Submission.Answer.WRONG_ANSWER),
                )

            assertFalse(cell.isAccepted)
            assertEquals(1, cell.wrongSubmissions)
            assertEquals(0, cell.penalty)
        }
    }

    @Nested
    inner class RefreshBatch {
        private val member2 = MockEntityFactory.member()
        private val problem2 = MockEntityFactory.problem()
        private val pairs = listOf(member to problem, member to problem2, member2 to problem)

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build no cells for empty pairs`(isFrozen: Boolean) {
            stubBatchSubmissions(emptyList(), emptyList())

            val cells = leaderboardCellBuilder.refreshBatch(contest, emptyList(), isFrozen)

            assertTrue(cells.isEmpty())
            verify(leaderboardCellCacheStore).cacheAll(contest.id, cells, isFrozen)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build cells for pairs with no submissions`(isFrozen: Boolean) {
            stubBatchSubmissions(pairs, emptyList())

            val cells = leaderboardCellBuilder.refreshBatch(contest, pairs, isFrozen)

            assertEquals(3, cells.size)
            pairs.zip(cells).forEach { (pair, cell) ->
                assertIdentity(cell, pair.first, pair.second)
                assertFalse(cell.isAccepted)
                assertNull(cell.acceptedAt)
                assertEquals(0, cell.wrongSubmissions)
                assertEquals(0, cell.judgingSubmissions)
                assertEquals(0, cell.penalty)
            }
            verify(leaderboardCellCacheStore).cacheAll(contest.id, cells, isFrozen)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should group submissions by member and problem when building cells`(isFrozen: Boolean) {
            val wrong =
                MockEntityFactory.submission(
                    member = member,
                    problem = problem,
                    answer = Submission.Answer.WRONG_ANSWER,
                    createdAt = OffsetDateTime.now().minusMinutes(30),
                )
            val accepted =
                MockEntityFactory.submission(
                    member = member,
                    problem = problem,
                    answer = Submission.Answer.ACCEPTED,
                )
            val judging =
                MockEntityFactory.submission(
                    member = member,
                    problem = problem2,
                    status = Submission.Status.JUDGING,
                )
            stubBatchSubmissions(pairs, listOf(accepted, judging, wrong))

            val cells = leaderboardCellBuilder.refreshBatch(contest, pairs, isFrozen)

            assertEquals(3, cells.size)

            assertIdentity(cells[0], member, problem)
            assertTrue(cells[0].isAccepted)
            assertEquals(accepted.createdAt, cells[0].acceptedAt)
            assertEquals(1, cells[0].wrongSubmissions)
            assertEquals(20 + minutesSinceStart(accepted), cells[0].penalty)

            assertIdentity(cells[1], member, problem2)
            assertFalse(cells[1].isAccepted)
            assertEquals(1, cells[1].judgingSubmissions)
            assertEquals(0, cells[1].penalty)

            assertIdentity(cells[2], member2, problem)
            assertFalse(cells[2].isAccepted)
            assertEquals(0, cells[2].wrongSubmissions)
            assertEquals(0, cells[2].judgingSubmissions)

            verify(leaderboardCellCacheStore).cacheAll(contest.id, cells, isFrozen)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should only query the repository matching the frozen flag`(isFrozen: Boolean) {
            stubBatchSubmissions(pairs, emptyList())

            leaderboardCellBuilder.refreshBatch(contest, pairs, isFrozen)

            val ids = pairs.map { (member, problem) -> member.id to problem.id }
            if (isFrozen) {
                verify(frozenSubmissionRepository).findAllByMemberIdAndProblemIdIn(ids)
                verifyNoInteractions(submissionRepository)
            } else {
                verify(submissionRepository).findAllByMemberIdAndProblemIdIn(ids)
                verifyNoInteractions(frozenSubmissionRepository)
            }
        }
    }
}

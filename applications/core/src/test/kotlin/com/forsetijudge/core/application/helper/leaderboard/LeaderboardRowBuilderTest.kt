package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.repository.ProblemRepository
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Nested
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class LeaderboardRowBuilderTest {
    private val leaderboardCellBuilder = mock<LeaderboardCellBuilder>()
    private val problemRepository = mock<ProblemRepository>()
    private val leaderboardRowBuilder = LeaderboardRowBuilder(leaderboardCellBuilder, problemRepository)

    private val contest = MockEntityFactory.contest(startAt = OffsetDateTime.now().minusHours(3))
    private val problem1 = MockEntityFactory.problem(contest = contest)
    private val problem2 = MockEntityFactory.problem(contest = contest)
    private val problems = listOf(problem1, problem2)

    init {
        whenever(problemRepository.findAllByContestId(contest.id)).thenReturn(problems)
    }

    private val member1 = MockEntityFactory.member(contest = contest, name = "Member 1")
    private val member2 = MockEntityFactory.member(contest = contest, name = "Member 2")
    private val members = listOf(member1, member2)
    private val pairs: List<Pair<Member, Problem>> = members.flatMap { member -> problems.map { member to it } }

    private val acceptedMinute = 30
    private val acceptedPenalty = 30
    private val cells: Map<Pair<Member, Problem>, Leaderboard.Cell> =
        pairs.associateWith { (member, problem) ->
            if (member == member1 && problem == problem1) {
                MockModelFactory.leaderboardCell(
                    memberId = member.id,
                    problemId = problem.id,
                    isAccepted = true,
                    acceptedAt = contest.startAt.plusMinutes(acceptedMinute.toLong()),
                    penalty = acceptedPenalty,
                )
            } else {
                MockModelFactory.leaderboardCell(memberId = member.id, problemId = problem.id)
            }
        }

    private fun cellsOf(member: Member) = problems.map { cells.getValue(member to it) }

    private fun assertRow(
        row: Leaderboard.Row,
        member: Member,
    ) {
        val expectedCells = cellsOf(member)
        assertEquals(member.id, row.memberId)
        assertEquals(member.name, row.memberName)
        assertEquals(member.type, row.memberType)
        assertEquals(expectedCells.count { it.isAccepted }, row.score)
        assertEquals(expectedCells.sumOf { it.penalty }, row.penalty)
        assertEquals(if (member == member1) acceptedMinute else null, row.latestAcceptedMinute)
        assertEquals(expectedCells, row.cells)
    }

    private fun assertRows(rows: List<Leaderboard.Row>) {
        assertEquals(members.size, rows.size)
        members.zip(rows).forEach { (member, row) -> assertRow(row, member) }
    }

    private fun assertMemberWithoutCells(rows: List<Leaderboard.Row>) {
        assertEquals(cellsOf(member1), rows[0].cells)
        assertTrue(rows[1].cells.isEmpty())
        assertEquals(0, rows[1].score)
        assertEquals(0, rows[1].penalty)
        assertEquals(null, rows[1].latestAcceptedMinute)
    }

    @Nested
    inner class Get {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should get leaderboard row correctly`(isFrozen: Boolean) {
            problems.forEach {
                whenever(leaderboardCellBuilder.get(contest, member1, it, isFrozen)).thenReturn(cells.getValue(member1 to it))
            }

            val row = leaderboardRowBuilder.get(contest, member1, isFrozen)

            assertRow(row, member1)
        }
    }

    @Nested
    inner class GetAll {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should get leaderboard rows for all members`(isFrozen: Boolean) {
            whenever(leaderboardCellBuilder.getAll(contest, pairs, isFrozen)).thenReturn(cells.values.toList())

            val rows = leaderboardRowBuilder.getAll(contest, members, isFrozen)

            assertRows(rows)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should return empty cells for members without cells`(isFrozen: Boolean) {
            whenever(leaderboardCellBuilder.getAll(contest, pairs, isFrozen)).thenReturn(cellsOf(member1))

            val rows = leaderboardRowBuilder.getAll(contest, members, isFrozen)

            assertMemberWithoutCells(rows)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should return no rows for empty members`(isFrozen: Boolean) {
            whenever(leaderboardCellBuilder.getAll(contest, emptyList(), isFrozen)).thenReturn(emptyList())

            val rows = leaderboardRowBuilder.getAll(contest, emptyList(), isFrozen)

            assertTrue(rows.isEmpty())
        }
    }

    @Nested
    inner class Refresh {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build leaderboard row correctly`(isFrozen: Boolean) {
            problems.forEach {
                whenever(leaderboardCellBuilder.refresh(contest, member1, it, isFrozen)).thenReturn(cells.getValue(member1 to it))
            }

            val row = leaderboardRowBuilder.refresh(contest, member1, isFrozen)

            assertRow(row, member1)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should use the latest accepted minute as the tiebreaker`(isFrozen: Boolean) {
            val minutes = listOf(problem1 to 50L, problem2 to 10L)
            minutes.forEach { (problem, minute) ->
                whenever(leaderboardCellBuilder.refresh(contest, member1, problem, isFrozen)).thenReturn(
                    MockModelFactory.leaderboardCell(
                        memberId = member1.id,
                        problemId = problem.id,
                        isAccepted = true,
                        acceptedAt = contest.startAt.plusMinutes(minute),
                    ),
                )
            }

            val row = leaderboardRowBuilder.refresh(contest, member1, isFrozen)

            assertEquals(2, row.score)
            assertEquals(50, row.latestAcceptedMinute)
        }
    }

    @Nested
    inner class RefreshAll {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should build leaderboard rows for all members`(isFrozen: Boolean) {
            whenever(leaderboardCellBuilder.refreshBatch(contest, pairs, isFrozen)).thenReturn(cells.values.toList())

            val rows = leaderboardRowBuilder.refreshAll(contest, members, isFrozen)

            assertRows(rows)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should return empty cells for members without cells`(isFrozen: Boolean) {
            whenever(leaderboardCellBuilder.refreshBatch(contest, pairs, isFrozen)).thenReturn(cellsOf(member1))

            val rows = leaderboardRowBuilder.refreshAll(contest, members, isFrozen)

            assertMemberWithoutCells(rows)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should return no rows for empty members`(isFrozen: Boolean) {
            whenever(leaderboardCellBuilder.refreshBatch(contest, emptyList(), isFrozen)).thenReturn(emptyList())

            val rows = leaderboardRowBuilder.refreshAll(contest, emptyList(), isFrozen)

            assertTrue(rows.isEmpty())
        }
    }
}

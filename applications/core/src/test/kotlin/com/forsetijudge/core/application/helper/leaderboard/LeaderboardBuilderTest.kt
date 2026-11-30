package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.concurrency.LeaderboardBuilderLocker
import com.forsetijudge.core.port.output.repository.MemberRepository
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Nested
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.util.UUID

class LeaderboardBuilderTest {
    private val memberRepository = mock<MemberRepository>()
    private val leaderboardRowBuilder = mock<LeaderboardRowBuilder>()
    private val leaderboardBuilderLocker = mock<LeaderboardBuilderLocker>()

    private val leaderboardBuilder =
        LeaderboardBuilder(
            memberRepository,
            leaderboardRowBuilder,
            leaderboardBuilderLocker,
        )

    private val contest = MockEntityFactory.contest()

    private fun id(value: Int) = UUID.fromString("00000000-0000-0000-0000-00000000000$value")

    private fun row(
        name: String,
        score: Int = 1,
        penalty: Int = 1,
        latestAcceptedMinute: Int? = 10,
        type: Member.Type = Member.Type.CONTESTANT,
        id: UUID = UUID.randomUUID(),
    ) = MockModelFactory.leaderboardRow(
        memberId = id,
        memberName = name,
        memberType = type,
        score = score,
        penalty = penalty,
        latestAcceptedMinute = latestAcceptedMinute,
    )

    private fun stubMembers(rows: List<Leaderboard.Row>): List<Member> {
        val members = rows.map { MockEntityFactory.member(id = it.memberId, contest = contest) }
        whenever(
            memberRepository.findAllByContestIdAndTypeIn(
                contest.id,
                setOf(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT),
            ),
        ).thenReturn(members)
        return members
    }

    private fun ranksOf(leaderboard: Leaderboard) = leaderboard.rows.map { Triple(it.memberName, it.overallRank, it.rank) }

    // Each row is worse than the next one in a single criterion, and the last two are only distinguished by id
    private val sortableRows =
        listOf(
            row("E", score = 0, penalty = 0, latestAcceptedMinute = null),
            row("D", penalty = 10),
            row("C", latestAcceptedMinute = 20),
            row("B"),
            row("A", id = id(2)),
            row("A", id = id(1)),
        )
    private val sortedRanks =
        listOf(
            Triple("A", 1, 1),
            Triple("A", 1, 1),
            Triple("B", 1, 1),
            Triple("C", 4, 4),
            Triple("D", 5, 5),
            Triple("E", 6, 6),
        )

    private val mixedRows =
        listOf(
            row("C", score = 1),
            row("U2", score = 2, type = Member.Type.UNOFFICIAL_CONTESTANT),
            row("B", score = 2),
            row("U1", score = 3, type = Member.Type.UNOFFICIAL_CONTESTANT),
            row("A", score = 2),
        )
    private val mixedRanks =
        listOf(
            Triple("U1", 1, null),
            Triple("A", 2, 1),
            Triple("B", 2, 1),
            Triple("U2", 2, null),
            Triple("C", 5, 3),
        )

    private fun assertSorted(
        leaderboard: Leaderboard,
        isFrozen: Boolean,
    ) {
        assertEquals(contest.id, leaderboard.contestId)
        assertEquals(contest.startAt, leaderboard.contestStartAt)
        assertEquals(isFrozen, leaderboard.isFrozen)
        assertEquals(sortedRanks, ranksOf(leaderboard))
        assertEquals(listOf(id(1), id(2)), leaderboard.rows.take(2).map { it.memberId })
    }

    @Nested
    inner class Get {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should sort rows and rank them with ties sharing the same rank`(isFrozen: Boolean) {
            val members = stubMembers(sortableRows)
            whenever(leaderboardRowBuilder.getAll(contest, members, isFrozen)).thenReturn(sortableRows)

            val leaderboard = leaderboardBuilder.get(contest, isFrozen)

            assertSorted(leaderboard, isFrozen)
        }

        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should rank unofficial contestants overall but not among contestants`(isFrozen: Boolean) {
            val members = stubMembers(mixedRows)
            whenever(leaderboardRowBuilder.getAll(contest, members, isFrozen)).thenReturn(mixedRows)

            val leaderboard = leaderboardBuilder.get(contest, isFrozen)

            assertEquals(mixedRanks, ranksOf(leaderboard))
        }
    }

    @Nested
    inner class Refresh {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should refresh, sort and rank rows while holding the lock`(isFrozen: Boolean) {
            val members = stubMembers(sortableRows)
            whenever(leaderboardRowBuilder.refreshAll(contest, members, isFrozen)).thenReturn(sortableRows)

            val leaderboard = leaderboardBuilder.refresh(contest, isFrozen)

            assertSorted(leaderboard, isFrozen)
            verify(leaderboardBuilderLocker).acquire(contest.id)
            verify(leaderboardBuilderLocker).release(contest.id)
        }
    }
}

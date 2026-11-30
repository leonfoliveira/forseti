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
import java.time.OffsetDateTime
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

    private val now = OffsetDateTime.now()
    private val contest = MockEntityFactory.contest(startAt = now.minusHours(3))

    private val member1 = MockEntityFactory.member(contest = contest, name = "E") // Worst score
    private val member2 = MockEntityFactory.member(contest = contest, name = "D") // Worst penalty
    private val member3 = MockEntityFactory.member(contest = contest, name = "C") // Worst lastAcceptedAt
    private val member4 = MockEntityFactory.member(contest = contest, name = "B") // Worst name
    private val member5 =
        MockEntityFactory.member(
            contest = contest,
            id = UUID.fromString("00000000-0000-0000-0000-000000000002"),
            name = "A",
        ) // Worst id
    private val member6 =
        MockEntityFactory.member(
            contest = contest,
            id = UUID.fromString("00000000-0000-0000-0000-000000000001"),
            name = "A",
        )
    private val members = listOf(member1, member2, member3, member4, member5, member6)

    private val row1 = buildRow(member1, 0, 0, emptyList())
    private val row2 = buildRow(member2, 1, 10, emptyList())
    private val row3 = buildRow(member3, 1, 1, listOf(MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(1))))
    private val row4 = buildRow(member4, 1, 1, listOf(MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))))
    private val row5 = buildRow(member5, 1, 1, listOf(MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))))
    private val row6 = buildRow(member6, 1, 1, listOf(MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))))

    init {
        contest.problems = listOf(MockEntityFactory.problem(contest = contest))
        whenever(
            memberRepository.findAllByContestIdAndTypeIn(
                contest.id,
                setOf(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT),
            ),
        ).thenReturn(members)
    }

    private val rows = listOf(row1, row2, row3, row4, row5, row6)

    private fun assertSortedLeaderboard(
        leaderboard: Leaderboard,
        isFrozen: Boolean,
    ) {
        assertEquals(
            Leaderboard(
                contestId = contest.id,
                contestStartAt = contest.startAt,
                isFrozen = isFrozen,
                rows = listOf(row6, row5, row4, row3, row2, row1),
            ),
            leaderboard,
        )
    }

    @Nested
    inner class Get {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should get leaderboard for contest`(isFrozen: Boolean) {
            whenever(leaderboardRowBuilder.getAll(contest, members, isFrozen)).thenReturn(rows)

            val leaderboard = leaderboardBuilder.get(contest, isFrozen)

            assertSortedLeaderboard(leaderboard, isFrozen)
        }
    }

    @Nested
    inner class Refresh {
        @ParameterizedTest
        @ValueSource(booleans = [true, false])
        fun `should refresh leaderboard for contest`(isFrozen: Boolean) {
            whenever(leaderboardRowBuilder.refreshAll(contest, members, isFrozen)).thenReturn(rows)

            val leaderboard = leaderboardBuilder.refresh(contest, isFrozen)

            assertSortedLeaderboard(leaderboard, isFrozen)
            verify(leaderboardBuilderLocker).acquire(contest.id)
            verify(leaderboardBuilderLocker).release(contest.id)
        }
    }

    private fun buildRow(
        member: Member,
        score: Int,
        penalty: Int,
        cells: List<Leaderboard.Cell>,
    ) = MockModelFactory
        .leaderboardRow(
            memberId = member.id,
            score = score,
            penalty = penalty,
            cells = cells,
        ).copy(
            memberName = member.name,
            memberType = member.type,
        )
}

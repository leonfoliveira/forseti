package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.concurrency.LeaderboardBuilderLocker
import com.forsetijudge.core.port.output.repository.MemberRepository
import org.junit.jupiter.api.Assertions.assertEquals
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

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should get leaderboard for contest`(isFrozen: Boolean) {
        val now = OffsetDateTime.now()

        val contest = MockEntityFactory.contest(startAt = now.minusHours(3))
        val problem = MockEntityFactory.problem(contest = contest)
        contest.problems = listOf(problem)

        val member1 = MockEntityFactory.member(contest = contest, name = "E") // Worst score
        val member2 = MockEntityFactory.member(contest = contest, name = "D") // Worst penalty
        val member3 = MockEntityFactory.member(contest = contest, name = "C") // Worst lastAcceptedAt
        val member4 = MockEntityFactory.member(contest = contest, name = "B") // Worst name
        val member5 =
            MockEntityFactory.member(
                contest = contest,
                id = UUID.fromString("00000000-0000-0000-0000-000000000002"),
                name = "A",
            ) // Worst id
        val member6 =
            MockEntityFactory.member(
                contest = contest,
                id = UUID.fromString("00000000-0000-0000-0000-000000000001"),
                name = "A",
            )

        val cell3 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(1))
        val cell4 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))
        val cell5 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))
        val cell6 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))

        val row1 = buildRow(member1, 0, 0, emptyList())
        val row2 = buildRow(member2, 1, 10, emptyList())
        val row3 = buildRow(member3, 1, 1, listOf(cell3))
        val row4 = buildRow(member4, 1, 1, listOf(cell4))
        val row5 = buildRow(member5, 1, 1, listOf(cell5))
        val row6 = buildRow(member6, 1, 1, listOf(cell6))

        whenever(
            memberRepository.findAllByContestIdAndTypeIn(
                contest.id,
                setOf(
                    Member.Type.CONTESTANT,
                    Member.Type.UNOFFICIAL_CONTESTANT,
                ),
            ),
        ).thenReturn(listOf(member1, member2, member3, member4, member5, member6))

        whenever(leaderboardRowBuilder.get(contest, member1, isFrozen)).thenReturn(row1)
        whenever(leaderboardRowBuilder.get(contest, member2, isFrozen)).thenReturn(row2)
        whenever(leaderboardRowBuilder.get(contest, member3, isFrozen)).thenReturn(row3)
        whenever(leaderboardRowBuilder.get(contest, member4, isFrozen)).thenReturn(row4)
        whenever(leaderboardRowBuilder.get(contest, member5, isFrozen)).thenReturn(row5)
        whenever(leaderboardRowBuilder.get(contest, member6, isFrozen)).thenReturn(row6)

        val leaderboard = leaderboardBuilder.get(contest, isFrozen)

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

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should refresh leaderboard for contest`(isFrozen: Boolean) {
        val now = OffsetDateTime.now()

        val contest = MockEntityFactory.contest(startAt = now.minusHours(3))
        val problem = MockEntityFactory.problem(contest = contest)
        contest.problems = listOf(problem)

        val member1 = MockEntityFactory.member(contest = contest, name = "E") // Worst score
        val member2 = MockEntityFactory.member(contest = contest, name = "D") // Worst penalty
        val member3 = MockEntityFactory.member(contest = contest, name = "C") // Worst lastAcceptedAt
        val member4 = MockEntityFactory.member(contest = contest, name = "B") // Worst name
        val member5 =
            MockEntityFactory.member(
                contest = contest,
                id = UUID.fromString("00000000-0000-0000-0000-000000000002"),
                name = "A",
            ) // Worst id
        val member6 =
            MockEntityFactory.member(
                contest = contest,
                id = UUID.fromString("00000000-0000-0000-0000-000000000001"),
                name = "A",
            )

        val cell3 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(1))
        val cell4 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))
        val cell5 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))
        val cell6 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))

        val row1 = buildRow(member1, 0, 0, emptyList())
        val row2 = buildRow(member2, 1, 10, emptyList())
        val row3 = buildRow(member3, 1, 1, listOf(cell3))
        val row4 = buildRow(member4, 1, 1, listOf(cell4))
        val row5 = buildRow(member5, 1, 1, listOf(cell5))
        val row6 = buildRow(member6, 1, 1, listOf(cell6))

        whenever(
            memberRepository.findAllByContestIdAndTypeIn(
                contest.id,
                setOf(
                    Member.Type.CONTESTANT,
                    Member.Type.UNOFFICIAL_CONTESTANT,
                ),
            ),
        ).thenReturn(listOf(member1, member2, member3, member4, member5, member6))

        whenever(leaderboardRowBuilder.refresh(contest, member1, isFrozen)).thenReturn(row1)
        whenever(leaderboardRowBuilder.refresh(contest, member2, isFrozen)).thenReturn(row2)
        whenever(leaderboardRowBuilder.refresh(contest, member3, isFrozen)).thenReturn(row3)
        whenever(leaderboardRowBuilder.refresh(contest, member4, isFrozen)).thenReturn(row4)
        whenever(leaderboardRowBuilder.refresh(contest, member5, isFrozen)).thenReturn(row5)
        whenever(leaderboardRowBuilder.refresh(contest, member6, isFrozen)).thenReturn(row6)

        val leaderboard = leaderboardBuilder.refresh(contest, isFrozen)

        assertEquals(
            Leaderboard(
                contestId = contest.id,
                contestStartAt = contest.startAt,
                isFrozen = isFrozen,
                rows = listOf(row6, row5, row4, row3, row2, row1),
            ),
            leaderboard,
        )
        verify(leaderboardBuilderLocker).acquire(contest.id)
        verify(leaderboardBuilderLocker).release(contest.id)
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

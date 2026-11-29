package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever

class LeaderboardRowBuilderTest {
    private val leaderboardCellBuilder = mock<LeaderboardCellBuilder>()
    private val leaderboardRowBuilder = LeaderboardRowBuilder(leaderboardCellBuilder)

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should get leaderboard row correctly`(isFrozen: Boolean) {
        val problem1 = MockEntityFactory.problem()
        val problem2 = MockEntityFactory.problem()
        val contest = MockEntityFactory.contest(problems = listOf(problem1, problem2))
        val member = MockEntityFactory.member(contest = contest)
        val cell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.get(eq(contest), eq(member), any(), any())).thenReturn(cell)

        val row = leaderboardRowBuilder.get(contest, member, isFrozen)

        assertEquals(member.id, row.memberId)
        assertEquals(member.name, row.memberName)
        assertEquals(member.type, row.memberType)
        assertEquals(0, row.score)
        assertEquals(0, row.penalty)
        assertEquals(null, row.latestAcceptedMinute)
        assertEquals(2, row.cells.size)
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should build leaderboard row correctly`(isFrozen: Boolean) {
        val problem1 = MockEntityFactory.problem()
        val problem2 = MockEntityFactory.problem()
        val contest = MockEntityFactory.contest(problems = listOf(problem1, problem2))
        val member = MockEntityFactory.member(contest = contest)
        val cell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.refresh(eq(contest), eq(member), any(), any())).thenReturn(cell)

        val row = leaderboardRowBuilder.refresh(contest, member, isFrozen)

        assertEquals(member.id, row.memberId)
        assertEquals(member.name, row.memberName)
        assertEquals(member.type, row.memberType)
        assertEquals(0, row.score)
        assertEquals(0, row.penalty)
        assertEquals(null, row.latestAcceptedMinute)
        assertEquals(2, row.cells.size)
    }
}

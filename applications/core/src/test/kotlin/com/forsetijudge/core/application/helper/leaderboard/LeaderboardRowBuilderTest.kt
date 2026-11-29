package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever

class LeaderboardRowBuilderTest {
    private val leaderboardCellBuilder = mock<LeaderboardCellBuilder>()
    private val leaderboardRowBuilder = LeaderboardRowBuilder(leaderboardCellBuilder)

    @Test
    fun `should build leaderboard row correctly`() {
        val problem1 = MockEntityFactory.problem()
        val problem2 = MockEntityFactory.problem()
        val submissions =
            listOf(
                MockEntityFactory.submission(problem = problem1),
            )
        val contest = MockEntityFactory.contest(problems = listOf(problem1, problem2))
        val member = MockEntityFactory.member(contest = contest)
        val cell = MockModelFactory.leaderboardCell()
        whenever(leaderboardCellBuilder.build(eq(contest), eq(member), any(), any())).thenReturn(cell)

        val row = leaderboardRowBuilder.build(contest, member, submissions)

        assertEquals(member.id, row.memberId)
        assertEquals(member.name, row.memberName)
        assertEquals(member.type, row.memberType)
        assertEquals(0, row.score)
        assertEquals(0, row.penalty)
        assertEquals(null, row.latestAcceptedMinute)
        assertEquals(2, row.cells.size)
    }
}

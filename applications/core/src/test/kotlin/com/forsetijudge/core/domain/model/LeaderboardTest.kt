package com.forsetijudge.core.domain.model

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.time.OffsetDateTime

class LeaderboardTest {
    @Test
    fun `test Leaderboard creation`() {
        val leaderboard =
            Leaderboard(
                contestId = IdGenerator.getUUID(),
                contestStartAt = OffsetDateTime.now(),
                isFrozen = false,
                rows =
                    listOf(
                        Leaderboard.Row(
                            overallRank = 1,
                            rank = 1,
                            memberId = IdGenerator.getUUID(),
                            memberName = "Contestant 1",
                            memberType = Member.Type.CONTESTANT,
                            score = 5,
                            penalty = 10,
                            latestAcceptedMinute = 30,
                            cells =
                                listOf(
                                    Leaderboard.Cell(
                                        memberId = IdGenerator.getUUID(),
                                        problemId = IdGenerator.getUUID(),
                                        problemLetter = 'A',
                                        problemColor = "#00FF00",
                                        isAccepted = true,
                                        acceptedAt = OffsetDateTime.now(),
                                        wrongSubmissions = 1,
                                        judgingSubmissions = 0,
                                        penalty = 5,
                                    ),
                                ),
                        ),
                    ),
            )

        assertEquals(1, leaderboard.rows.size)
        assertEquals(1, leaderboard.rows[0].cells.size)
    }
}

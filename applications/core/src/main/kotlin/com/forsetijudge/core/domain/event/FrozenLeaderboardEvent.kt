package com.forsetijudge.core.domain.event

import com.forsetijudge.core.domain.model.Leaderboard
import java.util.UUID

interface FrozenLeaderboardEvent : BusinessEvent {
    /**
     * Event triggered when a frozen leaderboard cell is updated.
     *
     * @param contestId The ID of the contest associated with the leaderboard cell.
     * @param cell The updated leaderboard cell.
     */
    data class CellUpdated(
        val contestId: UUID,
        val cell: Leaderboard.Cell,
    ) : FrozenLeaderboardEvent
}

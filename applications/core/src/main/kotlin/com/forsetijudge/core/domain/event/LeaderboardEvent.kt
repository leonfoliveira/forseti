package com.forsetijudge.core.domain.event

import com.forsetijudge.core.domain.model.Leaderboard
import java.util.UUID

interface LeaderboardEvent : BusinessEvent {
    /**
     * Event triggered when a leaderboard cell is updated.
     *
     * @param contestId The ID of the contest associated with the leaderboard cell.
     * @param cell The updated leaderboard cell.
     */
    data class CellUpdated(
        val contestId: UUID,
        val cell: Leaderboard.Cell,
    ) : LeaderboardEvent

    /**
     * Event triggered when the cached cells of a contest no longer match its problems, for example after a problem
     * is deleted or its letter or color changes.
     *
     * @param contestId The ID of the contest whose live and frozen leaderboard caches are outdated.
     */
    data class Invalidated(
        val contestId: UUID,
    ) : LeaderboardEvent
}

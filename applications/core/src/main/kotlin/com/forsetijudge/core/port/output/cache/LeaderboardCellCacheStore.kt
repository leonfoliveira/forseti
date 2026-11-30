package com.forsetijudge.core.port.output.cache

import com.forsetijudge.core.domain.model.Leaderboard
import java.util.UUID

interface LeaderboardCellCacheStore {
    /**
     * Caches a cell of the leaderboard.
     *
     * @param contestId The ID of the contest to which the cell belongs.
     * @param cell The cell to be cached.
     * @param isFrozen A boolean indicating whether the cell is frozen or not.
     */
    fun cache(
        contestId: UUID,
        cell: Leaderboard.Cell,
        isFrozen: Boolean,
    )

    /**
     * Caches multiple cells of the leaderboard.
     *
     * @param contestId The ID of the contest to which the cells belong.
     * @param cells The list of cells to be cached.
     * @param isFrozen A boolean indicating whether the cells are frozen or not.
     */
    fun cacheAll(
        contestId: UUID,
        cells: List<Leaderboard.Cell>,
        isFrozen: Boolean,
    )

    /**
     * Retrieves a cached cell of the leaderboard.
     *
     * @param contestId The ID of the contest for which to retrieve the cached cells.
     * @param memberId The ID of the member for which to retrieve the cached cells.
     * @param problemId The ID of the problem for which to retrieve the cached cells.
     * @param isFrozen A boolean indicating whether to retrieve frozen cells or not.
     * @return The cached cell of the leaderboard, or null if not found.
     */
    fun get(
        contestId: UUID,
        memberId: UUID,
        problemId: UUID,
        isFrozen: Boolean,
    ): Leaderboard.Cell?

    /**
     * Retrieves all cached cells of the leaderboard for a given contest.
     *
     * @param contestId The ID of the contest for which to retrieve the cached cells.
     * @param isFrozen A boolean indicating whether to retrieve frozen cells or not.
     * @return A list of cached cells of the leaderboard.
     */
    fun getAll(
        contestId: UUID,
        isFrozen: Boolean,
    ): List<Leaderboard.Cell>

    /**
     * Evicts all cached cells of the leaderboard for a given contest.
     *
     * @param contestId The ID of the contest for which to evict the cached cells.
     * @param isFrozen A boolean indicating whether to evict frozen cells or not.
     */
    fun evictAll(
        contestId: UUID,
        isFrozen: Boolean,
    )
}

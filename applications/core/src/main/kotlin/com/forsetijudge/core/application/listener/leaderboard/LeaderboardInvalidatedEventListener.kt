package com.forsetijudge.core.application.listener.leaderboard

import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Evicts the live and frozen leaderboard cells of a contest once the change that outdated them commits, so they are
 * rebuilt from the committed problems on the next read.
 */
@Component
@Suppress("unused")
class LeaderboardInvalidatedEventListener(
    private val leaderboardCellCacheStore: LeaderboardCellCacheStore,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    fun handle(event: LeaderboardEvent.Invalidated) {
        logger.info("Evicting leaderboard caches of contest with id: ${event.contestId}")

        leaderboardCellCacheStore.evictAll(contestId = event.contestId, isFrozen = false)
        leaderboardCellCacheStore.evictAll(contestId = event.contestId, isFrozen = true)
    }
}

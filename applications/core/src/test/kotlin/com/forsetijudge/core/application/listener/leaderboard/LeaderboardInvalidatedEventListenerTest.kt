package com.forsetijudge.core.application.listener.leaderboard

import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import java.util.UUID

class LeaderboardInvalidatedEventListenerTest {
    private val leaderboardCellCacheStore = mock<LeaderboardCellCacheStore>()
    private val listener = LeaderboardInvalidatedEventListener(leaderboardCellCacheStore)

    @Test
    fun `evicts the live and frozen leaderboard caches of the contest`() {
        val contestId = UUID.randomUUID()

        listener.handle(LeaderboardEvent.Invalidated(contestId))

        verify(leaderboardCellCacheStore).evictAll(contestId = contestId, isFrozen = false)
        verify(leaderboardCellCacheStore).evictAll(contestId = contestId, isFrozen = true)
    }
}

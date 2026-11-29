package com.forsetijudge.core.infrastructure.redis

import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.testcontainer.TestContainerFloci
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.testcontainers.junit.jupiter.Testcontainers

@Testcontainers
class LeaderboardRedisCacheStoreIntegrationTest : TestContainerFloci() {
    private val store = LeaderboardRedisCellCacheStore(redisTemplate, objectMapper)

    @Test
    fun `caches cells and retrieves all by contest`() {
        val contestId = UUID.randomUUID()
        val cellA = MockModelFactory.leaderboardCell(isAccepted = true, penalty = 10)
        val cellB = MockModelFactory.leaderboardCell(problemLetter = 'B', wrongSubmissions = 2)
        val otherContestCell = MockModelFactory.leaderboardCell()

        store.cache(contestId, cellA, false)
        store.cache(contestId, cellB, false)
        store.cache(UUID.randomUUID(), otherContestCell, false)

        val cells = store.getAll(contestId, false)

        assertEquals(setOf(cellA, cellB), cells.toSet())
        assertTrue(redisTemplate.getExpire("${LeaderboardRedisCellCacheStore.STORE_KEY}:$contestId") > 0)

        store.evict(contestId, false)

        val cellsAfterEviction = store.getAll(contestId, false)

        assertEquals(emptyList<Leaderboard.Cell>(), cellsAfterEviction)
    }

    @Test
    fun `caches frozen cells and retrieves all by contest`() {
        val contestId = UUID.randomUUID()
        val cellA = MockModelFactory.leaderboardCell(isAccepted = true, penalty = 10)
        val cellB = MockModelFactory.leaderboardCell(problemLetter = 'B', wrongSubmissions = 2)
        val otherContestCell = MockModelFactory.leaderboardCell()

        store.cache(contestId, cellA, true)
        store.cache(contestId, cellB, true)
        store.cache(UUID.randomUUID(), otherContestCell, true)

        val cells = store.getAll(contestId, true)

        assertEquals(setOf(cellA, cellB), cells.toSet())
        assertTrue(redisTemplate.getExpire("${LeaderboardRedisCellCacheStore.FROZEN_STORE_KEY}:$contestId") > 0)

        store.evict(contestId, true)

        val cellsAfterEviction = store.getAll(contestId, true)

        assertEquals(emptyList<Leaderboard.Cell>(), cellsAfterEviction)
    }
}

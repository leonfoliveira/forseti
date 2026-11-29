package com.forsetijudge.core.infrastructure.redis

import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.testcontainer.TestContainerFloci
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertNull
import org.testcontainers.junit.jupiter.Testcontainers

@Testcontainers
class LeaderboardRedisCacheStoreIntegrationTest : TestContainerFloci() {
    private val store = LeaderboardRedisCellCacheStore(redisTemplate, objectMapper)

    @Test
    fun `caches cells and retrieves all by contest`() {
        val contestId = UUID.randomUUID()
        val cell = MockModelFactory.leaderboardCell(isAccepted = true, penalty = 10)

        store.cache(contestId, cell, false)

        val cachedCell = store.get(contestId, cell.memberId, cell.problemId, false)

        assertEquals(cell, cachedCell)
        assertTrue(redisTemplate.getExpire("${LeaderboardRedisCellCacheStore.STORE_KEY}:$contestId") > 0)

        store.evict(contestId, false)

        val cachedCellAfterEviction = store.get(contestId, cell.memberId, cell.problemId, false)

        assertNull(cachedCellAfterEviction)
    }

    @Test
    fun `caches frozen cells and retrieves all by contest`() {
        val contestId = UUID.randomUUID()
        val cell = MockModelFactory.leaderboardCell(isAccepted = true, penalty = 10)

        store.cache(contestId, cell, true)

        val cachedCell = store.get(contestId, cell.memberId, cell.problemId, true)

        assertEquals(cell, cachedCell)
        assertTrue(redisTemplate.getExpire("${LeaderboardRedisCellCacheStore.STORE_KEY}:$contestId") > 0)

        store.evict(contestId, true)

        val cachedCellAfterEviction = store.get(contestId, cell.memberId, cell.problemId, true)

        assertNull(cachedCellAfterEviction)
    }
}

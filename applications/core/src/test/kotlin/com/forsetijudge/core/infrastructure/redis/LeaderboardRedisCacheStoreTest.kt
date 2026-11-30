package com.forsetijudge.core.infrastructure.redis

import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.testcontainer.TestContainerFloci
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertNull
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.data.redis.core.StringRedisTemplate
import org.testcontainers.junit.jupiter.Testcontainers
import tools.jackson.databind.ObjectMapper
import java.util.UUID

@Testcontainers
@SpringBootTest
class LeaderboardRedisCacheStoreTest(
    redisTemplate: StringRedisTemplate,
    objectMapper: ObjectMapper,
) : TestContainerFloci() {
    private val store = LeaderboardRedisCellCacheStore(redisTemplate, objectMapper)

    @Test
    fun `caches cells and retrieves all by contest`() {
        val contestId = UUID.randomUUID()
        val cell = MockModelFactory.leaderboardCell(isAccepted = true, penalty = 10)

        store.cache(contestId, cell, false)

        val cachedCell = store.get(contestId, cell.memberId, cell.problemId, false)

        assertEquals(cell, cachedCell)

        store.evictAll(contestId, false)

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

        store.evictAll(contestId, true)

        val cachedCellAfterEviction = store.get(contestId, cell.memberId, cell.problemId, true)

        assertNull(cachedCellAfterEviction)
    }
}

package com.forsetijudge.core.infrastructure.redis

import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.util.SafeLogger
import java.util.UUID
import org.springframework.data.redis.core.StringRedisTemplate
import org.springframework.stereotype.Component
import tools.jackson.databind.ObjectMapper
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.toJavaDuration

@Component
class LeaderboardRedisCellCacheStore(
    private val redisTemplate: StringRedisTemplate,
    private val objectMapper: ObjectMapper,
) : LeaderboardCellCacheStore {
    private val logger = SafeLogger(this::class)

    companion object {
        const val STORE_KEY = "leaderboard"
        const val FROZEN_STORE_KEY = "frozen_leaderboard"
        const val CELL_TTL_MILLIS = 6 * 60 * 60 * 1000L
    }

    override fun cache(
        contestId: UUID,
        cell: Leaderboard.Cell,
        isFrozen: Boolean,
    ) {
        val storeKey = if (isFrozen) FROZEN_STORE_KEY else STORE_KEY
        val cellKey = "$storeKey:$contestId:cell:${cell.memberId}:${cell.problemId}"
        val contestKey = "$storeKey:$contestId"
        logger.info("Caching leaderboard cell with cellKey = $cellKey and contestKey = $contestKey")

        val rawCell = objectMapper.writeValueAsString(cell)
        redisTemplate.opsForValue().set(cellKey, rawCell)
        redisTemplate.opsForSet().add(contestKey, cellKey)
        setExpiration(contestKey)
        setExpiration(cellKey)

        logger.info("Leaderboard cell cached successfully")
    }

    override fun getAll(
        contestId: UUID,
        isFrozen: Boolean,
    ): List<Leaderboard.Cell> {
        val storeKey = if (isFrozen) FROZEN_STORE_KEY else STORE_KEY
        val contestKey = "$storeKey:$contestId"
        logger.info("Retrieving all leaderboard cells for contestKey: $contestKey")

        val cellKeys = redisTemplate.opsForSet().members(contestKey)
        if (cellKeys.isNullOrEmpty()) {
            logger.info("No cell keys found for contestKey: $contestKey")
            return emptyList()
        }
        setExpiration(contestKey)
        cellKeys.forEach { setExpiration(it) }
        val rawCells = redisTemplate.opsForValue().multiGet(cellKeys)
        if (rawCells.isNullOrEmpty()) {
            logger.info("No leaderboard cells found for contestKey: $contestKey")
            return emptyList()
        }

        val cells =
            rawCells.map { rawCell ->
                objectMapper.readValue(rawCell, Leaderboard.Cell::class.java)
            }

        logger.info("Retrieved ${cells.size} leaderboard cells")
        return cells
    }

    override fun evict(
        contestId: UUID,
        isFrozen: Boolean,
    ) {
        val storeKey = if (isFrozen) FROZEN_STORE_KEY else STORE_KEY
        val contestKey = "$storeKey:$contestId"
        logger.info("Evicting all leaderboard cells for contestKey: $contestKey")

        val cellKeys = redisTemplate.opsForSet().members(contestKey)
        if (!cellKeys.isNullOrEmpty()) {
            redisTemplate.delete(cellKeys)
            logger.info("Deleted ${cellKeys.size} leaderboard cells for contestKey: $contestKey")
        }

        redisTemplate.delete(contestKey)
        logger.info("Deleted contest key: $contestKey")
    }

    /**
     * Set the expiration time for the given contest key and its associated cell keys to prevent stale data from accumulating in Redis.
     * Clean up by size is not necessary because the number of cells is expected to be small and the expiration time will ensure that old data is removed automatically.
     *
     * @param contestKey The key of the contest for which to set the expiration time.
     */
    private fun setExpiration(contestKey: String) {
        redisTemplate.expire(contestKey, CELL_TTL_MILLIS.milliseconds.toJavaDuration())
    }
}

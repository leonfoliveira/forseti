package com.forsetijudge.core.infrastructure.redis

import com.forsetijudge.core.domain.exception.ServiceUnavailableException
import com.forsetijudge.core.port.output.concurrency.LeaderboardBuilderLocker
import com.forsetijudge.core.util.SafeLogger
import java.time.Duration
import java.util.UUID
import org.springframework.data.redis.core.StringRedisTemplate
import org.springframework.stereotype.Component

@Component
class RedisLeaderboardBuilderLocker(
    private val redisTemplate: StringRedisTemplate,
) : LeaderboardBuilderLocker {
    private val logger = SafeLogger(this::class)

    companion object {
        const val STORE_KEY = "lock:leaderboard_builder"
        val TIME_OUT: Duration = Duration.ofMillis(5000)
        val ATTEMPT_DELAY: Duration = Duration.ofMillis(100)
        val TTL: Duration = Duration.ofMillis(5000)
    }

    override fun acquire(contestId: UUID) {
        val lockKey = "$STORE_KEY:$contestId"
        logger.info("Acquiring lock for lockKey: $lockKey")

        val deadline = System.currentTimeMillis() + TIME_OUT.toMillis()
        while (!redisTemplate.opsForValue().setIfAbsent(lockKey, "locked", TIME_OUT)) {
            Thread.sleep(ATTEMPT_DELAY)
            if (System.currentTimeMillis() > deadline) {
                throw ServiceUnavailableException("Could not acquire lock within timeout of ${TIME_OUT.toMillis()}ms")
            }
        }

        setExpiration(lockKey)
    }

    override fun release(contestId: UUID) {
        val lockKey = "$STORE_KEY:$contestId"
        logger.info("Releasing lock for lockKey: $lockKey")
        redisTemplate.delete(lockKey)
    }

    fun setExpiration(lockKey: String) {
        logger.info("Setting expiration for lockKey: $lockKey to ${TTL.toMillis()}ms")
        redisTemplate.expire(lockKey, TTL)
    }
}

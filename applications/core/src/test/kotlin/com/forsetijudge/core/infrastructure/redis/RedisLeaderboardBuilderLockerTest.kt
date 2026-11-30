package com.forsetijudge.core.infrastructure.redis

import com.forsetijudge.core.testcontainer.TestContainerFloci
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.data.redis.core.StringRedisTemplate
import org.testcontainers.junit.jupiter.Testcontainers

@Testcontainers
@SpringBootTest
class RedisLeaderboardBuilderLockerTest(
    private val redisTemplate: StringRedisTemplate,
) : TestContainerFloci() {
    private val locker = RedisLeaderboardBuilderLocker(redisTemplate)

    private val trackedContestIds = mutableSetOf<UUID>()

    @AfterEach
    fun tearDown() {
        trackedContestIds.forEach { contestId ->
            redisTemplate.delete("${RedisLeaderboardBuilderLocker.STORE_KEY}:$contestId")
        }
        trackedContestIds.clear()
    }

    private fun trackContest(contestId: UUID = UUID.randomUUID()): UUID {
        trackedContestIds.add(contestId)
        return contestId
    }

    @Test
    fun `acquires and releases a leaderboard lock for contest`() {
        val contestId = trackContest()
        val redisKey = "${RedisLeaderboardBuilderLocker.STORE_KEY}:$contestId"

        locker.acquire(contestId)
        assertEquals("locked", redisTemplate.opsForValue().get(redisKey))

        locker.release(contestId)
        assertFalse(redisTemplate.hasKey(redisKey))

        // Can re-acquire after release
        locker.acquire(contestId)
        assertEquals("locked", redisTemplate.opsForValue().get(redisKey))
        locker.release(contestId)
    }

    @Test
    fun `allows independent locks for different contests`() {
        val firstContest = trackContest()
        val secondContest = trackContest()

        locker.acquire(firstContest)
        locker.acquire(secondContest)

        assertEquals(
            "locked",
            redisTemplate.opsForValue().get("${RedisLeaderboardBuilderLocker.STORE_KEY}:$firstContest"),
        )
        assertEquals(
            "locked",
            redisTemplate.opsForValue().get("${RedisLeaderboardBuilderLocker.STORE_KEY}:$secondContest"),
        )

        locker.release(firstContest)
        assertFalse(redisTemplate.hasKey("${RedisLeaderboardBuilderLocker.STORE_KEY}:$firstContest"))
        assertEquals(
            "locked",
            redisTemplate.opsForValue().get("${RedisLeaderboardBuilderLocker.STORE_KEY}:$secondContest"),
        )

        locker.release(secondContest)
    }

    @Test
    fun `waits until lock is released by another caller`() {
        val contestId = trackContest()
        val executor = Executors.newSingleThreadExecutor()

        try {
            locker.acquire(contestId)
            val secondAcquired = AtomicBoolean(false)

            val future: Future<Boolean> =
                executor.submit(
                    Callable {
                        locker.acquire(contestId)
                        secondAcquired.set(true)
                        true
                    },
                )

            Thread.sleep(250)
            assertFalse(secondAcquired.get(), "Second caller should wait while lock is held")

            locker.release(contestId)

            assertTrue(future.get(2, TimeUnit.SECONDS))
            assertTrue(secondAcquired.get())
            locker.release(contestId)
        } finally {
            executor.shutdownNow()
        }
    }
}

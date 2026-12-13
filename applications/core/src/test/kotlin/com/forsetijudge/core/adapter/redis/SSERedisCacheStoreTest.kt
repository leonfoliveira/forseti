package com.forsetijudge.core.adapter.redis

import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.testcontainer.TestContainerFloci
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.data.redis.core.StringRedisTemplate
import org.testcontainers.junit.jupiter.Testcontainers
import tools.jackson.databind.ObjectMapper
import java.time.OffsetDateTime
import java.util.UUID

@Testcontainers
@SpringBootTest
class SSERedisCacheStoreTest(
    private val redisTemplate: StringRedisTemplate,
    objectMapper: ObjectMapper,
) : TestContainerFloci() {
    private val ttlSeconds = 600L
    private val store = SSERedisCacheStore(redisTemplate, objectMapper, ttlSeconds)

    @Test
    fun `expires the replay key of a room that receives no new message`() {
        val room = "room-${UUID.randomUUID()}"

        store.cache(SSEFanoutMessage(room, "EVENT", mapOf("a" to 1)))

        val ttl = redisTemplate.getExpire("sse_messages:$room")
        assertTrue(ttl in 1..ttlSeconds, "Expected the key to expire, but its TTL is $ttl")
    }

    @Test
    fun `returns the messages created at or after a timestamp, with their ids`() {
        val room = "room-${UUID.randomUUID()}"
        val now = OffsetDateTime.now()
        val older = SSEFanoutMessage(room, "EVENT", mapOf("a" to 1), createdAt = now.minusSeconds(5))
        val current = SSEFanoutMessage(room, "EVENT", mapOf("a" to 2), createdAt = now)
        store.cache(older)
        store.cache(current)

        val messages = store.getAllMessagesByRoomAfterTimestamp(room, now)

        assertEquals(listOf(current.id), messages.map { it.id })
    }
}

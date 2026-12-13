package com.forsetijudge.core.adapter.redis

import com.forsetijudge.core.domain.model.Session
import com.forsetijudge.core.port.output.cache.SessionCache
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.data.redis.core.StringRedisTemplate
import org.springframework.stereotype.Component
import tools.jackson.databind.ObjectMapper
import java.time.Duration
import java.util.UUID

@Component
class SessionRedisCacheStore(
    private val redisTemplate: StringRedisTemplate,
    private val objectMapper: ObjectMapper,
    private val dateTimeUtil: DateTimeUtil,
) : SessionCache {
    private val logger = SafeLogger(this::class)

    companion object {
        const val STORE_KEY = "session"
        const val MEMBER_STORE_KEY = "session:member"
    }

    /**
     * Stores the given session in the Redis cache. Using two indexes:
     * sessionId -> session and memberId -> sessionId
     */
    override fun cache(session: Session) {
        val key = "${STORE_KEY}:${session.id}"
        val memberKey = "${MEMBER_STORE_KEY}:${session.member.id}"
        val ttl = Duration.between(dateTimeUtil.now(), session.expiresAt)
        logger.info("Caching session for member key $memberKey")

        val rawSession = objectMapper.writeValueAsString(session)
        redisTemplate.opsForValue().set(key, rawSession, ttl)
        redisTemplate.opsForValue().set(memberKey, session.id.toString(), ttl)

        clean(session)

        logger.info("Session cached successfully")
    }

    override fun get(id: UUID): Session? {
        val key = "${STORE_KEY}:$id"
        logger.info("Retrieving session from cache")

        val rawSession = redisTemplate.opsForValue().get(key)
        if (rawSession == null) {
            logger.info("No session found in cache")
            return null
        }

        val session = objectMapper.readValue(rawSession, Session::class.java)
        logger.info("Session retrieved successfully from cache")
        return session
    }

    override fun getByMemberId(memberId: UUID): Session? {
        val memberKey = "${MEMBER_STORE_KEY}:$memberId"
        logger.info("Retrieving session with member key $memberKey")

        val sessionId = redisTemplate.opsForValue().get(memberKey) ?: return null
        return get(UUID.fromString(sessionId))
    }

    override fun evict(session: Session) {
        val key = "${STORE_KEY}:${session.id}"
        val memberKey = "${MEMBER_STORE_KEY}:${session.member.id}"
        logger.info("Evicting session for member key $memberKey")

        redisTemplate.delete(key)
        redisTemplate.delete(memberKey)

        logger.info("Session evicted successfully for member key $memberKey")
    }

    override fun evictByMemberId(memberId: UUID) {
        val memberKey = "${MEMBER_STORE_KEY}:$memberId"
        logger.info("Evicting sessions with member key $memberKey")

        val sessionId = redisTemplate.opsForValue().get(memberKey)

        redisTemplate.delete(memberKey)
        if (sessionId != null) {
            val sessionKey = "${STORE_KEY}:$sessionId"
            redisTemplate.delete(sessionKey)
        }

        logger.info("Session evicted successfully")
    }

    /**
     * Sets the expiration time for the given session key and its associated member key to prevent stale data from accumulating in Redis.
     * @param session The session to clean up.
     */
    private fun clean(session: Session) {
        val key = "${STORE_KEY}:${session.id}"
        val memberKey = "${MEMBER_STORE_KEY}:${session.member.id}"
        val ttl = Duration.between(dateTimeUtil.now(), session.expiresAt)
        logger.info("Setting expiration for session of member key $memberKey to $ttl")

        redisTemplate.expire(key, ttl)
        redisTemplate.expire(memberKey, ttl)

        logger.info("Expiration set successfully for session of member key $memberKey")
    }
}

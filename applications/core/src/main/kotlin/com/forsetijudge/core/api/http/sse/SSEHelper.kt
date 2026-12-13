package com.forsetijudge.core.api.http.sse

import com.forsetijudge.core.adapter.redis.SSERedisCacheStore
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.util.Metrics
import com.forsetijudge.core.util.SafeLogger
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import java.io.IOException
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.util.concurrent.ConcurrentHashMap

@Component
class SSEHelper(
    private val redisSSERedisCacheStore: SSERedisCacheStore,
) {
    private val logger = SafeLogger(this::class)
    private val emitters = ConcurrentHashMap<String, MutableSet<SseEmitter>>()

    /**
     * Subscribe to a room for SSE events.
     *
     * @param room The room to subscribe to.
     * @param emitter The SseEmitter to use for sending events.
     */
    fun subscribe(
        room: String,
        emitter: SseEmitter,
    ) {
        logger.info("New SSE subscription for room $room")

        val roomEmitters = emitters.computeIfAbsent(room) { ConcurrentHashMap.newKeySet() }
        if (roomEmitters.add(emitter)) {
            Metrics.sseConnections.add(1)
        }

        emitter.onCompletion { unsubscribe(room, emitter) }
        emitter.onTimeout { unsubscribe(room, emitter) }
        emitter.onError { unsubscribe(room, emitter) }
        emitter.send(SseEmitter.event().name("connect").data("connected"))
    }

    /**
     * Unsubscribe from a room for SSE events.
     *
     * @param room The room to unsubscribe from.
     * @param emitter The SseEmitter to remove from the room.
     */
    fun unsubscribe(
        room: String,
        emitter: SseEmitter,
    ) {
        logger.info("New SSE unsubscription for room $room")
        emitters[room]?.let { roomEmitters ->
            if (roomEmitters.remove(emitter)) {
                Metrics.sseConnections.add(-1)
            }
            if (roomEmitters.isEmpty()) {
                emitters.remove(room, roomEmitters)
            }
        }
    }

    /**
     * Complete all emitters from a room for SSE events.
     *
     * @param room The room to unsubscribe all emitters from.
     */
    fun completeAll(room: String) {
        logger.info("Completing all SSE emitters for room $room")
        emitters[room]?.let { roomEmitters ->
            roomEmitters.forEach { emitter ->
                emitter.complete()
            }
        }
    }

    /**
     * Emit an event to a room. The id of the event is [SSEFanoutMessage.eventId].
     *
     * @param message The message to be sent, containing the event room, name and data.
     */
    fun emit(message: SSEFanoutMessage) {
        logger.info("Emitting event ${message.eventName} to room ${message.room}")

        val roomEmitters = emitters[message.room]?.toList() ?: return

        for (emitter in roomEmitters) {
            try {
                emitter.send(
                    SseEmitter
                        .event()
                        .id(message.eventId)
                        .name(message.eventName)
                        .data(message.data),
                )
            } catch (e: Exception) {
                logger.error("Error sending SSE to room ${message.room}", e)
                unsubscribe(message.room, emitter)
            }
        }
    }

    /**
     * Emit missed messages to a room after a specific event ID.
     *
     * @param room The room to emit missed messages to.
     * @param lastEventId The last event ID received by the client.
     * @param emitter The SseEmitter to use for sending events.
     */
    fun emitMissedMessages(
        room: String,
        lastEventId: String,
        emitter: SseEmitter,
    ) {
        logger.info("Emitting missed messages to room $room after lastEventId $lastEventId")

        // Event ids are <millis>-<message id>; ids of older versions have only the milliseconds
        val lastMillis = lastEventId.substringBefore('-').toLongOrNull()
        if (lastMillis == null) {
            logger.info("Ignoring malformed lastEventId $lastEventId")
            return
        }
        val lastMessageId = lastEventId.substringAfter('-', "").takeIf { it.isNotEmpty() }

        // The client already received the last event: replay the others of its millisecond, which it may not have
        // received, and every later one
        val messages =
            redisSSERedisCacheStore
                .getAllMessagesByRoomAfterTimestamp(
                    room,
                    OffsetDateTime.ofInstant(
                        Instant.ofEpochMilli(lastMillis),
                        ZoneOffset.UTC,
                    ),
                ).filter {
                    if (lastMessageId == null) {
                        it.createdAt.toInstant().toEpochMilli() > lastMillis
                    } else {
                        it.id.toString() != lastMessageId
                    }
                }

        messages.forEach {
            try {
                emitter.send(
                    SseEmitter
                        .event()
                        .id(it.eventId)
                        .name(it.eventName)
                        .data(it.data),
                )
            } catch (e: Exception) {
                logger.error("Error sending missed SSE to room $room", e)
                unsubscribe(room, emitter)
                return
            }
        }
    }

    /**
     * Send a heartbeat event to all rooms to keep the connections alive.
     */
    @Scheduled(fixedRate = 15000)
    fun heartbeat() {
        logger.debug("Sending heartbeat to all rooms")
        for ((room, roomEmitters) in emitters) {
            for (emitter in roomEmitters.toList()) {
                try {
                    emitter.send(SseEmitter.event().name("heartbeat").data("heartbeat"))
                } catch (e: Exception) {
                    unsubscribe(room, emitter)

                    if (
                        e !is IOException && e !is IllegalStateException
                    ) {
                        logger.error(
                            "Unexpected error sending heartbeat to room $room",
                            e,
                        )
                    }
                }
            }
        }
    }
}

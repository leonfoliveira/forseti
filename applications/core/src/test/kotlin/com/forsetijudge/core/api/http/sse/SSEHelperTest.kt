package com.forsetijudge.core.api.http.sse

import com.forsetijudge.core.adapter.redis.SSERedisCacheStore
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.atLeastOnce
import org.mockito.kotlin.clearInvocations
import org.mockito.kotlin.doNothing
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import java.io.IOException
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset

class SSEHelperTest {
    private val room = "test-room"
    private val eventName = "test-event"
    private val data = "test-data"
    private val sseRedisCacheStore = mock<SSERedisCacheStore>()
    val helper = SSEHelper(sseRedisCacheStore)

    @Test
    fun `subscribe should add emitter and register lifecycle callbacks`() {
        val emitter = mock<SseEmitter>()

        helper.subscribe(room, emitter)

        verify(emitter).onCompletion(any())
        verify(emitter).onTimeout(any())
        verify(emitter).onError(any())
        verify(emitter).send(any<SseEmitter.SseEventBuilder>())

        helper.unsubscribe(room, emitter)
    }

    @Test
    fun `emit should send event to all emitters in the room`() {
        val emitter1 = mock<SseEmitter>()
        val emitter2 = mock<SseEmitter>()

        helper.emit(SSEFanoutMessage(room, eventName, data))
        verify(emitter1, never()).send(any<SseEmitter.SseEventBuilder>())
        verify(emitter2, never()).send(any<SseEmitter.SseEventBuilder>())

        helper.subscribe(room, emitter1)
        helper.subscribe(room, emitter2)

        val message = SSEFanoutMessage(room, eventName, data)
        helper.emit(message)

        verify(emitter1, atLeastOnce()).send(any<SseEmitter.SseEventBuilder>())
        verify(emitter2, atLeastOnce()).send(any<SseEmitter.SseEventBuilder>())

        helper.unsubscribe(room, emitter1)
        helper.unsubscribe(room, emitter2)
    }

    @Test
    fun `emit should do nothing if room does not exist`() {
        val message = SSEFanoutMessage("non-existent-room", eventName, data)
        helper.emit(message)
    }

    @Test
    fun `emit should unsubscribe on error`() {
        val emitter = mock<SseEmitter>()

        helper.subscribe(room, emitter)

        val message = SSEFanoutMessage(room, eventName, data)
        whenever(emitter.send(any<SseEmitter.SseEventBuilder>())).thenThrow(IOException("Test exception"))
        assertDoesNotThrow {
            helper.emit(message)
        }
    }

    @Test
    fun `unsubscribe should remove emitter and clean up empty rooms`() {
        val emitter = mock<SseEmitter>()
        val message = SSEFanoutMessage(room, eventName, data)

        assertDoesNotThrow {
            helper.unsubscribe(room, emitter)
        }
        helper.subscribe(room, emitter)
        helper.emit(message)

        verify(emitter, times(2)).send(any<SseEmitter.SseEventBuilder>())

        helper.unsubscribe(room, emitter)

        helper.emit(message)
        verify(emitter, times(2)).send(any<SseEmitter.SseEventBuilder>()) // count shouldn't increase
    }

    @Test
    fun `completeAll should complete all emitters in the room`() {
        val emitter1 = mock<SseEmitter>()
        val emitter2 = mock<SseEmitter>()
        val completionCaptor1 = argumentCaptor<Runnable>()
        val completionCaptor2 = argumentCaptor<Runnable>()
        val message = SSEFanoutMessage(room, eventName, data)

        doNothing().whenever(emitter1).onCompletion(completionCaptor1.capture())
        doNothing().whenever(emitter2).onCompletion(completionCaptor2.capture())

        assertDoesNotThrow {
            helper.completeAll(room)
        }
        helper.subscribe(room, emitter1)
        helper.subscribe(room, emitter2)

        clearInvocations(emitter1, emitter2)

        helper.completeAll(room)

        verify(emitter1).complete()
        verify(emitter2).complete()

        completionCaptor1.firstValue.run()
        completionCaptor2.firstValue.run()

        helper.emit(message)

        verify(emitter1, never()).send(any<SseEmitter.SseEventBuilder>())
        verify(emitter2, never()).send(any<SseEmitter.SseEventBuilder>())
    }

    @Test
    fun `completion or timeout callback should automatically unsubscribe emitter`() {
        val emitter = mock<SseEmitter>()
        val completionCaptor = argumentCaptor<Runnable>()
        val message = SSEFanoutMessage(room, eventName, data)

        doNothing().whenever(emitter).onCompletion(completionCaptor.capture())

        helper.subscribe(room, emitter)

        clearInvocations(emitter)

        completionCaptor.firstValue.run()

        helper.emit(message)

        verify(emitter, never()).send(any<SseEmitter.SseEventBuilder>())
    }

    @Test
    fun `emits missed messages after a specific event ID`() {
        val emitter = mock<SseEmitter>()
        val lastEventId = "1"
        val message1 = SSEFanoutMessage(room, eventName, data)
        val message2 = SSEFanoutMessage(room, eventName, data)

        whenever(
            sseRedisCacheStore.getAllMessagesByRoomAfterTimestamp(
                room,
                OffsetDateTime.ofInstant(
                    Instant.ofEpochMilli(lastEventId.toLong()),
                    ZoneOffset.UTC,
                ),
            ),
        ).thenReturn(listOf(message1, message2))

        helper.emitMissedMessages(room, lastEventId, emitter)

        verify(emitter, times(2)).send(any<SseEmitter.SseEventBuilder>())
    }

    @Test
    fun `does not replay the last event the client received`() {
        val emitter = mock<SseEmitter>()
        val createdAt = OffsetDateTime.parse("2026-01-01T12:00:00.123Z")
        val received = SSEFanoutMessage(room, eventName, data, createdAt = createdAt)
        val sameMillisecond = SSEFanoutMessage(room, eventName, data, createdAt = createdAt)
        val later = SSEFanoutMessage(room, eventName, data, createdAt = createdAt.plusSeconds(1))
        whenever(sseRedisCacheStore.getAllMessagesByRoomAfterTimestamp(room, createdAt))
            .thenReturn(listOf(received, sameMillisecond, later))

        helper.emitMissedMessages(room, received.eventId, emitter)

        // The received event was sent again, so a contestant saw an accepted verdict twice
        verify(emitter, times(2)).send(any<SseEmitter.SseEventBuilder>())
    }

    @Test
    fun `replays only later events for an event id without message id`() {
        val emitter = mock<SseEmitter>()
        val createdAt = OffsetDateTime.parse("2026-01-01T12:00:00.123Z")
        val received = SSEFanoutMessage(room, eventName, data, createdAt = createdAt)
        val later = SSEFanoutMessage(room, eventName, data, createdAt = createdAt.plusSeconds(1))
        whenever(sseRedisCacheStore.getAllMessagesByRoomAfterTimestamp(room, createdAt))
            .thenReturn(listOf(received, later))

        helper.emitMissedMessages(room, createdAt.toInstant().toEpochMilli().toString(), emitter)

        verify(emitter, times(1)).send(any<SseEmitter.SseEventBuilder>())
    }

    @Test
    fun `ignores a malformed event id`() {
        val emitter = mock<SseEmitter>()

        helper.emitMissedMessages(room, "not-an-id", emitter)

        verify(sseRedisCacheStore, never()).getAllMessagesByRoomAfterTimestamp(any(), any())
        verify(emitter, never()).send(any<SseEmitter.SseEventBuilder>())
    }

    @Test
    fun `event ids are unique within a millisecond`() {
        val createdAt = OffsetDateTime.parse("2026-01-01T12:00:00.123Z")
        val first = SSEFanoutMessage(room, eventName, data, createdAt = createdAt)
        val second = SSEFanoutMessage(room, eventName, data, createdAt = createdAt)

        assertNotEquals(first.eventId, second.eventId)
        assertTrue(first.eventId.startsWith("${createdAt.toInstant().toEpochMilli()}-"))
    }

    @Test
    fun `emitMissedMessages should unsubscribe on error`() {
        val emitter = mock<SseEmitter>()
        val lastEventId = "1"
        val message1 = SSEFanoutMessage(room, eventName, data)

        whenever(
            sseRedisCacheStore.getAllMessagesByRoomAfterTimestamp(
                room,
                OffsetDateTime.ofInstant(
                    Instant.ofEpochMilli(lastEventId.toLong()),
                    ZoneOffset.UTC,
                ),
            ),
        ).thenReturn(listOf(message1))

        whenever(emitter.send(any<SseEmitter.SseEventBuilder>())).thenThrow(IOException("Test exception"))

        assertDoesNotThrow {
            helper.emitMissedMessages(room, lastEventId, emitter)
        }
    }

    @Test
    fun `emits heartbeat messages to keep the connection alive`() {
        val emitter = mock<SseEmitter>()

        helper.subscribe(room, emitter)
        helper.heartbeat()

        verify(emitter, times(2)).send(any<SseEmitter.SseEventBuilder>())
    }

    @Test
    fun `heartbeat should unsubscribe emitters on error`() {
        val emitter = mock<SseEmitter>()

        helper.subscribe(room, emitter)
        whenever(emitter.send(any<SseEmitter.SseEventBuilder>())).thenThrow(RuntimeException("Test exception"))

        assertDoesNotThrow {
            helper.heartbeat()
        }
    }
}

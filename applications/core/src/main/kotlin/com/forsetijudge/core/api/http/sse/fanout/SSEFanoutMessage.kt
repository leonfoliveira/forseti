package com.forsetijudge.core.api.http.sse.fanout

import com.fasterxml.jackson.annotation.JsonIgnore
import com.forsetijudge.core.util.IdGenerator
import java.time.OffsetDateTime
import java.util.UUID

data class SSEFanoutMessage(
    val room: String,
    val eventName: String,
    val data: Any,
    val createdAt: OffsetDateTime = OffsetDateTime.now(),
    /**
     * Tells apart messages of a room created in the same millisecond, which share the timestamp of their event id.
     */
    val id: UUID = IdGenerator.getUUID(),
) {
    /**
     * The SSE event id: the creation time in milliseconds since epoch, then the message id, as `<millis>-<id>`. A
     * reconnecting client sends it back as Last-Event-ID.
     */
    @get:JsonIgnore
    val eventId: String
        get() = "${createdAt.toInstant().toEpochMilli()}-$id"
}

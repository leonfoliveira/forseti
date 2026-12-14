package com.forsetijudge.core.domain.event

import java.util.UUID

interface BalloonEvent : BusinessEvent {
    /**
     * Event triggered when a balloon is created.
     */
    data class Created(
        val balloonId: UUID,
    ) : BalloonEvent

    /**
     * Event triggered when a balloon is updated.
     */
    data class Updated(
        val balloonId: UUID,
    ) : BalloonEvent
}

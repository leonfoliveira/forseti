package com.forsetijudge.core.domain.event

import java.time.OffsetDateTime
import java.util.UUID

interface ContestEvent : BusinessEvent {
    /**
     * Event triggered when a contest is created.
     *
     * @property contestId The contest that was created.
     */
    data class Created(
        val contestId: UUID,
    ) : ContestEvent

    /**
     * Event triggered when a contest is updated.
     *
     * @property contestId The contest that was updated.
     * @property memberId The member who updated the contest.
     */
    data class Updated(
        val contestId: UUID,
        val memberId: UUID,
    ) : ContestEvent

    /**
     * Event triggered when a contest is force started, after its start time is set to now.
     *
     * @property contestId The contest that was force started.
     * @property memberId The member who force started the contest.
     */
    data class ForceStarted(
        val contestId: UUID,
        val memberId: UUID,
    ) : ContestEvent

    /**
     * Event triggered when a contest is deleted.
     *
     * @property contestId The contest that was deleted.
     */
    data class Deleted(
        val contestId: UUID,
    ) : ContestEvent

    /**
     * Event triggered when a contest is frozen.
     *
     * @property contestId The contest that was frozen.
     */
    data class Frozen(
        val contestId: UUID,
    ) : ContestEvent

    /**
     * Event triggered when a contest is unfrozen.
     *
     * @property contestId The contest that was unfrozen.
     * @property frozenAt The time when the contest was unfrozen.
     */
    data class Unfrozen(
        val contestId: UUID,
        val frozenAt: OffsetDateTime,
    ) : ContestEvent

    /**
     * Event triggered when a contest is paused.
     *
     * @property contestId The contest that was paused.
     */
    data class Paused(
        val contestId: UUID,
    ) : ContestEvent

    /**
     * Event triggered when a contest is resumed.
     *
     * @property contestId The contest that was resumed.
     */
    data class Resumed(
        val contestId: UUID,
    ) : ContestEvent
}

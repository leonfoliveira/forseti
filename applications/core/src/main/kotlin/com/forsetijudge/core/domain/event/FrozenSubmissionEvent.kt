package com.forsetijudge.core.domain.event

import java.util.UUID

interface FrozenSubmissionEvent : BusinessEvent {
    /**
     * Event triggered when a new frozen submission is created
     *
     * @param submissionId the created submission
     */
    data class Created(
        val submissionId: UUID,
    ) : FrozenSubmissionEvent

    /**
     * Event triggered when a frozen submission is updated
     *
     * @param submissionId the updated submission
     */
    data class Updated(
        val submissionId: UUID,
    ) : FrozenSubmissionEvent
}

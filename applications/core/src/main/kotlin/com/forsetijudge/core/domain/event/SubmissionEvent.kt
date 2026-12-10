package com.forsetijudge.core.domain.event

import java.util.UUID

interface SubmissionEvent : BusinessEvent {
    /**
     * Event triggered when a new submission is created
     *
     * @param submissionId the created submission
     */
    data class Created(
        val submissionId: UUID,
    ) : SubmissionEvent

    /**
     * Event triggered when a submission is resubmitted
     *
     * @param submissionId the resubmitted submission
     */
    data class Resubmitted(
        val submissionId: UUID,
    ) : SubmissionEvent

    /**
     * Event triggered when submissions of a contest are resubmitted in bulk
     *
     * @param contestId the contest of the resubmitted submissions
     * @param submissionIds the resubmitted submissions
     */
    data class BulkResubmitted(
        val contestId: UUID,
        val submissionIds: List<UUID>,
    ) : SubmissionEvent

    /**
     * Event triggered when a submission is updated
     *
     * @param submissionId the updated submission
     */
    data class Updated(
        val submissionId: UUID,
    ) : SubmissionEvent
}

package com.forsetijudge.core.port.input.usecase.submission

import java.util.UUID

interface FailSubmissionUseCase {
    /**
     * Marks a submission as failed.
     */
    fun execute(command: Command)

    /**
     * Command for failing a submission.
     *
     * @param submissionId The ID of the submission to be marked as failed.
     * @param judgingId The ID of the judging attempt that failed.
     */
    data class Command(
        val submissionId: UUID,
        val judgingId: UUID,
    )
}

package com.forsetijudge.core.port.input.usecase.submission

import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import java.util.UUID

interface UpdateSubmissionAnswerUseCase {
    /**
     * Updates the answer of an existing submission.
     *
     * @param command The command containing the submission ID and the new answer.
     * @return The updated submission with its code result.
     */
    fun execute(command: Command): SubmissionWithCodeAndExecutionsResponseDTO

    /**
     * Command for updating the answer of a submission.
     *
     * @param contestId The ID of the contest to which the submission belongs.
     * @param submissionId The ID of the submission to be updated.
     * @param version The version of the entity the change was made from; an outdated one is refused.
     * @param answer The new answer to be set for the submission.
     */
    data class Command(
        val contestId: UUID,
        val submissionId: UUID,
        val version: Long,
        val answer: Submission.Answer,
    )
}

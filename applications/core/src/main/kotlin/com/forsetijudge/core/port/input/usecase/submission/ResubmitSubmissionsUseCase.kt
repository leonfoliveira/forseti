package com.forsetijudge.core.port.input.usecase.submission

import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import java.util.UUID

interface ResubmitSubmissionsUseCase {
    /**
     * Resubmits every submission of a contest that matches all the given filters, sending them back to the autojudge.
     *
     * @param command The command containing the contest ID and the optional filters.
     * @return The resubmitted submissions with their code and executions.
     */
    fun execute(command: Command): List<SubmissionWithCodeAndExecutionsResponseDTO>

    /**
     * Command for resubmitting submissions in bulk. A null filter matches every submission.
     *
     * @param contestId The ID of the contest whose submissions will be resubmitted.
     * @param memberId Only resubmit submissions of this member.
     * @param problemId Only resubmit submissions of this problem.
     * @param status Only resubmit submissions with this status.
     */
    data class Command(
        val contestId: UUID,
        val memberId: UUID? = null,
        val problemId: UUID? = null,
        val status: Submission.Status? = null,
    )
}

package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Execution
import java.util.UUID

/**
 * Accessor for persistence operations related to Execution entity
 */
interface ExecutionRepository : BaseRepository<Execution> {
    /**
     * Finds all executions of a submission, ordered by creation time.
     *
     * @param submissionId The ID of the submission.
     * @return The executions of the submission, ordered by creation time.
     */
    fun findAllBySubmissionId(submissionId: UUID): List<Execution>

    /**
     * Finds all executions of the given submissions, ordered by creation time.
     *
     * @param submissionIds The IDs of the submissions.
     * @return The executions of the submissions, ordered by creation time.
     */
    fun findAllBySubmissionIdIn(submissionIds: Collection<UUID>): List<Execution>
}

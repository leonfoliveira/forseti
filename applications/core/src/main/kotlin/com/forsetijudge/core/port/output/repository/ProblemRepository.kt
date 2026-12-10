package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Problem
import java.util.UUID

/**
 * Accessor for persistence operations related to Problem entity
 */
interface ProblemRepository : BaseRepository<Problem> {
    /**
     * Finds a problem by its ID and contest ID.
     *
     * @param id The ID of the problem.
     * @param contestId The ID of the contest.
     * @return The problem if found, or null if not found.
     */
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Problem?

    /**
     * Finds all problems of a contest, ordered by letter.
     *
     * @param contestId The ID of the contest.
     * @return The problems of the contest, ordered by letter.
     */
    fun findAllByContestId(contestId: UUID): List<Problem>
}

package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Balloon
import java.util.UUID

/**
 * Accessor for persistence operations related to Balloon entity
 */
interface BalloonRepository : BaseRepository<Balloon> {
    /**
     * Finds a balloon by its ID and contest ID.
     *
     * @param id The ID of the balloon.
     * @param contestId The ID of the contest.
     * @return The balloon if found, or null if not found.
     */
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Balloon?

    /**
     * Whether a contestant already has a balloon for a problem.
     *
     * @param memberId The ID of the contestant.
     * @param problemId The ID of the problem.
     * @return True if the balloon exists.
     */
    fun existsByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): Boolean

    /**
     * Finds a page of the balloons of a contest, newest first.
     *
     * @param contestId The ID of the contest.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The balloons of the page, newest first.
     */
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Balloon>
}

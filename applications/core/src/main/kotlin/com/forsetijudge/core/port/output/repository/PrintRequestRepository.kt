package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.PrintRequest
import java.util.UUID

/**
 * Accessor for persistence operations related to PrintRequest entity
 */
interface PrintRequestRepository : BaseRepository<PrintRequest> {
    /**
     * Finds a print request by its ID and contest ID.
     *
     * @param id The ID of the print request.
     * @param contestId The ID of the contest.
     * @return The print request if found, or null if not found.
     */
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): PrintRequest?

    /**
     * Finds a page of the print requests of a contest, newest first.
     *
     * @param contestId The ID of the contest.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The print requests of the page, newest first.
     */
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<PrintRequest>

    /**
     * Finds a page of the print requests of a member in a contest, newest first.
     *
     * @param contestId The ID of the contest.
     * @param memberId The ID of the member.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The print requests of the page, newest first.
     */
    fun findPageByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        limit: Int,
    ): List<PrintRequest>
}

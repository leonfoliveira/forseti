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
     * Finds all print requests by contest ID.
     *
     * @param contestId The ID of the contest.
     * @return A list of print requests for the given contest ID.
     */
    fun findAllByContestId(contestId: UUID): List<PrintRequest>

    /**
     * Finds all print requests by contest ID and member ID.
     *
     * @param contestId The ID of the contest.
     * @param memberId The ID of the member.
     * @return A list of print requests for the given contest ID and member ID.
     */
    fun findAllByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
    ): List<PrintRequest>
}

package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Clarification
import java.util.UUID

interface ClarificationRepository : BaseRepository<Clarification> {
    /**
     * Finds a clarification by its ID and contest ID.
     *
     * @param id The ID of the clarification.
     * @param contestId The ID of the contest.
     * @return The clarification if found, or null if not found.
     */
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Clarification?

    /**
     * Finds all clarifications by contest ID.
     *
     * @param contestId The ID of the contest.
     * @return A list of clarifications for the given contest ID.
     */
    fun findAllByContestId(contestId: UUID): List<Clarification>

    /**
     * Finds all clarifications by contest ID and member ID or public status.
     *
     * @param contestId The ID of the contest.
     * @param memberId The ID of the member.
     * @return A list of clarifications for the given contest ID and member ID or public status.
     */
    fun findAllByContestIdAndMemberIdOrIsPublic(
        contestId: UUID,
        memberId: UUID,
    ): List<Clarification>

    /**
     * Finds all clarifications by contest ID and public status.
     *
     * @param contestId The ID of the contest.
     * @return A list of clarifications for the given contest ID and public status.
     */
    fun findAllByContestIdAndIsPublic(contestId: UUID): List<Clarification>
}

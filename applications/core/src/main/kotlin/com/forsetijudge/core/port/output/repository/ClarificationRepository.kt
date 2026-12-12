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
     * Finds a page of the clarifications of a contest, newest first.
     *
     * @param contestId The ID of the contest.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The clarifications of the page, newest first.
     */
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Clarification>

    /**
     * Finds a page of the clarifications of a contest asked by a member or public, newest first.
     *
     * @param contestId The ID of the contest.
     * @param memberId The ID of the member.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The clarifications of the page, newest first.
     */
    fun findPageByContestIdAndMemberIdOrIsPublic(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Clarification>

    /**
     * Finds a page of the public clarifications of a contest, newest first.
     *
     * @param contestId The ID of the contest.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The clarifications of the page, newest first.
     */
    fun findPageByContestIdAndIsPublic(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Clarification>
}

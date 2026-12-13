package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Contest
import java.util.UUID

/**
 * Accessor for persistence operations related to Contest entity
 */
interface ContestRepository : BaseRepository<Contest> {
    /**
     * Finds a contest by its slug.
     *
     * @param slug The slug of the contest.
     * @return The contest if found, or null if not found.
     */
    fun findBySlug(slug: String): Contest?

    /**
     * Finds a contest by its slug
     *
     * @param slug The slug of the contest.
     * @return The contest if found, or null if not found.
     */
    fun existsBySlug(slug: String): Boolean

    /**
     * Finds a contest by its slug, excluding a specific contest ID.
     *
     * @param slug The slug of the contest.
     * @param id The ID of the contest to exclude.
     * @return True if a contest with the given slug exists and has a different ID, false otherwise.
     */
    fun existsBySlugAndIdNot(
        slug: String,
        id: UUID,
    ): Boolean

    /**
     * Finds all contests ordered by their creation date.
     *
     * @return A list of contests ordered by their creation date.
     */
    fun findAllOrdersByCreatedAt(): List<Contest>

    /**
     * Finds a contest by its ID and locks its row against concurrent updates and shared locks until the transaction
     * ends. Freezing and unfreezing use it, so they wait for in-flight verdicts that hold [lockForShare].
     *
     * @param id The ID of the contest.
     * @return The contest if found, or null if not found.
     */
    fun findByIdForUpdate(id: UUID): Contest?

    /**
     * Re-reads a contest already loaded in the transaction under a shared lock held until the transaction ends.
     * Services that decide whether to copy a verdict to the frozen submissions call it first, so the decision uses the
     * committed freeze state and a concurrent freeze or unfreeze waits for them.
     *
     * @param contest The contest to re-read and lock.
     */
    fun lockForShare(contest: Contest)
}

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
}

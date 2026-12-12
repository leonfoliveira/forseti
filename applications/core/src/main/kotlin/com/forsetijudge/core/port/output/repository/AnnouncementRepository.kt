package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Announcement
import java.util.UUID

/**
 * Accessor for persistence operations related to Announcement entity
 */
interface AnnouncementRepository : BaseRepository<Announcement> {
    /**
     * Finds a page of the announcements of a contest, newest first.
     *
     * @param contestId The ID of the contest.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The announcements of the page, newest first.
     */
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Announcement>
}

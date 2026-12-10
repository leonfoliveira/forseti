package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Announcement
import java.util.UUID

/**
 * Accessor for persistence operations related to Announcement entity
 */
interface AnnouncementRepository : BaseRepository<Announcement> {
    /**
     * Finds all announcements of a contest, ordered by creation time.
     *
     * @param contestId The ID of the contest.
     * @return The announcements of the contest, ordered by creation time.
     */
    fun findAllByContestId(contestId: UUID): List<Announcement>
}

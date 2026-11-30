package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Attachment
import java.util.UUID

/**
 * Accessor for persistence operations related to Attachment entity
 */
interface AttachmentRepository : BaseRepository<Attachment> {
    /**
     * Finds an attachment by its ID and contest ID.
     *
     * @param id The ID of the attachment.
     * @param contestId The ID of the contest.
     * @return The attachment if found, or null if not found.
     */
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Attachment?
}

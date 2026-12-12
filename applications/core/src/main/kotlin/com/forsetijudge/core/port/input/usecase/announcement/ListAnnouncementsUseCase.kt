package com.forsetijudge.core.port.input.usecase.announcement

import com.forsetijudge.core.port.dto.response.announcement.AnnouncementResponseDTO
import java.util.UUID

interface ListAnnouncementsUseCase {
    /**
     * Lists the announcements of a contest, newest first, one page of
     * [com.forsetijudge.core.domain.Params.PAGE_SIZE] items at a time.
     *
     * @param command The command containing the contest ID and the page cursor.
     * @return The items of the page, newest first. Fewer than a full page means there are no older items.
     */
    fun execute(command: Command): List<AnnouncementResponseDTO>

    /**
     * Command object for listing a page.
     *
     * @property contestId The ID of the contest.
     * @property before The id of the oldest item already received, or null for the newest page.
     */
    data class Command(
        val contestId: UUID,
        val before: UUID? = null,
    )
}

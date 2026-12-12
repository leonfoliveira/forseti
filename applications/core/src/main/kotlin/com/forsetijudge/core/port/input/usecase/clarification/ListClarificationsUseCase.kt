package com.forsetijudge.core.port.input.usecase.clarification

import com.forsetijudge.core.port.dto.response.clarification.ClarificationResponseDTO
import java.util.UUID

interface ListClarificationsUseCase {
    /**
     * Lists the clarifications of a contest the current viewer can see: every clarification for ROOT, ADMIN, JUDGE
     * and AUDITOR, their own and the public ones for contestants, and the public ones for STAFF and spectators,
     * newest first, one page of [com.forsetijudge.core.domain.Params.PAGE_SIZE] items at a time.
     *
     * @param command The command containing the contest ID and the page cursor.
     * @return The items of the page, newest first. Fewer than a full page means there are no older items.
     */
    fun execute(command: Command): List<ClarificationResponseDTO>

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

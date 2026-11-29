package com.forsetijudge.core.port.input.usecase.announcement

import com.forsetijudge.core.domain.rules.Rules
import com.forsetijudge.core.port.dto.response.announcement.AnnouncementResponseDTO
import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.util.UUID

interface CreateAnnouncementUseCase {
    /**
     * Creates a new announcement for a contest.
     *
     * @param command The command containing the contest ID and announcement text.
     * @return The created announcement.
     */
    fun execute(
        @Valid command: Command,
    ): AnnouncementResponseDTO

    /**
     * Command object for creating a new announcement.
     *
     * @property contestId The ID of the contest for which the announcement is being created.
     * @property text The text of the announcement.
     */
    data class Command(
        val contestId: UUID,
        @field:NotBlank(message = "'text' must not be blank")
        @field:Size(
            max = Rules.ANNOUNCEMENT_TEXT_MAX_LENGTH,
            message = "'text' must be at most {max} characters long",
        )
        val text: String,
    )
}

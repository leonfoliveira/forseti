package com.forsetijudge.core.port.input.usecase.contest

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertValid
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertViolations
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.time.OffsetDateTime

class CreateContestUseCaseCommandTest {
    private val startAt = OffsetDateTime.now().plusHours(1)

    private val command =
        CreateContestUseCase.Command(
            slug = "contest_slug-1",
            title = "Contest",
            languages = listOf(Submission.Language.CPP_17),
            startAt = startAt,
            endAt = startAt.plusHours(5),
        )

    @Test
    fun `should accept a valid command`() {
        assertValid(command)
    }

    @Test
    fun `should reject blank slug`() {
        assertViolations(
            command.copy(slug = ""),
            "'slug' must not be blank",
            "'slug' can only contain letters, numbers, underscores and hyphens",
        )
    }

    @Test
    fun `should accept slug with maximum length`() {
        assertValid(command.copy(slug = "a".repeat(Params.CONTEST_SLUG_MAX_LENGTH)))
    }

    @Test
    fun `should reject slug longer than maximum length`() {
        assertViolations(
            command.copy(slug = "a".repeat(Params.CONTEST_SLUG_MAX_LENGTH + 1)),
            "'slug' must be at most ${Params.CONTEST_SLUG_MAX_LENGTH} characters long",
        )
    }

    @ParameterizedTest
    @ValueSource(strings = ["contest slug", "contest.slug", "contest/slug", "contést"])
    fun `should reject slug with invalid characters`(slug: String) {
        assertViolations(
            command.copy(slug = slug),
            "'slug' can only contain letters, numbers, underscores and hyphens",
        )
    }

    @Test
    fun `should reject blank title`() {
        assertViolations(command.copy(title = "   "), "'title' must not be blank")
    }

    @Test
    fun `should accept title with maximum length`() {
        assertValid(command.copy(title = "a".repeat(Params.CONTEST_TITLE_MAX_LENGTH)))
    }

    @Test
    fun `should reject title longer than maximum length`() {
        assertViolations(
            command.copy(title = "a".repeat(Params.CONTEST_TITLE_MAX_LENGTH + 1)),
            "'title' must be at most ${Params.CONTEST_TITLE_MAX_LENGTH} characters long",
        )
    }

    @Test
    fun `should reject empty languages`() {
        assertViolations(command.copy(languages = emptyList()), "'languages' must not be empty")
    }

    @Test
    fun `should reject startAt in the past`() {
        val pastStartAt = OffsetDateTime.now().minusHours(1)

        assertViolations(
            command.copy(startAt = pastStartAt, endAt = pastStartAt.plusHours(5)),
            "'startAt' must be in the future",
        )
    }

    @Test
    fun `should reject endAt before startAt`() {
        assertViolations(command.copy(endAt = startAt.minusMinutes(1)), "'endAt' must be after 'startAt'")
    }

    @Test
    fun `should reject endAt equal to startAt`() {
        assertViolations(command.copy(endAt = startAt), "'endAt' must be after 'startAt'")
    }
}

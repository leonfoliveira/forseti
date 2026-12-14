package com.forsetijudge.core.port.input.usecase.clarification

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertValid
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertViolations
import org.junit.jupiter.api.Test
import java.util.UUID

class AnswerClarificationUseCaseCommandTest {
    private fun command(text: String = "Answer") =
        AnswerClarificationUseCase.Command(contestId = UUID.randomUUID(), clarificationId = UUID.randomUUID(), version = 1L, text = text)

    @Test
    fun `should accept a valid command`() {
        assertValid(command())
    }

    @Test
    fun `should accept text with maximum length`() {
        assertValid(command(text = "a".repeat(Params.CLARIFICATION_ANSWER_TEXT_MAX_LENGTH)))
    }

    @Test
    fun `should reject blank text`() {
        assertViolations(command(text = " "), "'text' must not be blank")
    }

    @Test
    fun `should reject text longer than maximum length`() {
        assertViolations(
            command(text = "a".repeat(Params.CLARIFICATION_ANSWER_TEXT_MAX_LENGTH + 1)),
            "'text' must be at most ${Params.CLARIFICATION_ANSWER_TEXT_MAX_LENGTH} characters long",
        )
    }
}

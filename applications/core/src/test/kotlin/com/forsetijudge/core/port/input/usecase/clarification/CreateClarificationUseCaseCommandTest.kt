package com.forsetijudge.core.port.input.usecase.clarification

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertValid
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertViolations
import org.junit.jupiter.api.Test
import java.util.UUID

class CreateClarificationUseCaseCommandTest {
    private fun command(
        problemId: UUID? = UUID.randomUUID(),
        text: String = "Question",
    ) = CreateClarificationUseCase.Command(contestId = UUID.randomUUID(), problemId = problemId, text = text)

    @Test
    fun `should accept a valid command`() {
        assertValid(command())
    }

    @Test
    fun `should accept a command without problem`() {
        assertValid(command(problemId = null))
    }

    @Test
    fun `should accept text with maximum length`() {
        assertValid(command(text = "a".repeat(Params.CLARIFICATION_TEXT_MAX_LENGTH)))
    }

    @Test
    fun `should reject blank text`() {
        assertViolations(command(text = ""), "'text' must not be blank")
    }

    @Test
    fun `should reject text longer than maximum length`() {
        assertViolations(
            command(text = "a".repeat(Params.CLARIFICATION_TEXT_MAX_LENGTH + 1)),
            "'text' must be at most ${Params.CLARIFICATION_TEXT_MAX_LENGTH} characters long",
        )
    }
}

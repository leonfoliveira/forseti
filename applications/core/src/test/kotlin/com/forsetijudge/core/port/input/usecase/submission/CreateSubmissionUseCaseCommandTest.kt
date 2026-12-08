package com.forsetijudge.core.port.input.usecase.submission

import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertValid
import org.junit.jupiter.api.Test
import java.util.UUID

class CreateSubmissionUseCaseCommandTest {
    @Test
    fun `should accept a valid command`() {
        val command =
            CreateSubmissionUseCase.Command(
                contestId = UUID.randomUUID(),
                problemId = UUID.randomUUID(),
                language = Submission.Language.PYTHON_312,
                code = AttachmentCommandDTO(id = UUID.randomUUID()),
            )

        assertValid(command)
    }
}

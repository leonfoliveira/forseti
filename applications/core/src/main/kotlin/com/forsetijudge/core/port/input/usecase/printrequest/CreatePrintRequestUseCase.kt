package com.forsetijudge.core.port.input.usecase.printrequest

import com.forsetijudge.core.port.dto.response.printrequest.PrintRequestResponseDTO
import java.util.UUID

interface CreatePrintRequestUseCase {
    /**
     * Creates a new print request for a SUBMISSION_CODE attachment in the given contest.
     *
     * @param command The command containing the contest ID and attachment ID.
     * @return A [PrintRequestResponseDTO] representing the created print request.
     */
    fun execute(command: Command): PrintRequestResponseDTO

    /**
     * Command class representing the input parameters for creating a print request.
     *
     * @property contestId The ID of the contest for which the print request is being created.
     * @property attachmentId The ID of the SUBMISSION_CODE attachment to print: a submission's code or a standalone upload.
     */
    data class Command(
        val contestId: UUID,
        val attachmentId: UUID,
    )
}

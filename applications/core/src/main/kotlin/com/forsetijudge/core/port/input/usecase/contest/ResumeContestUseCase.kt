package com.forsetijudge.core.port.input.usecase.contest

import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import java.util.UUID

interface ResumeContestUseCase {
    /**
     * Resumes the contest with the given ID.
     *
     * @param command The command containing the contest ID to be resumed.
     * @return A ContestWithMembersAndProblemsResponseDTO containing the updated contest information.
     */
    fun execute(command: Command): ContestWithMembersAndProblemsResponseDTO

    /**
     * Command class representing the input parameters for resuming a contest.
     *
     * @property contestId The unique identifier of the contest to be resumed.
     */
    data class Command(
        val contestId: UUID,
        val version: Long,
    )
}

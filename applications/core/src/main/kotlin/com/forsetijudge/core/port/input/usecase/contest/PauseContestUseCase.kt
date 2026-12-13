package com.forsetijudge.core.port.input.usecase.contest

import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import java.util.UUID

interface PauseContestUseCase {
    /**
     * Pauses the contest with the given ID.
     *
     * @param command The command containing the contest ID to be paused.
     * @return A ContestWithMembersAndProblemsResponseDTO containing the updated contest information.
     */
    fun execute(command: Command): ContestWithMembersAndProblemsResponseDTO

    /**
     * Command class representing the input parameters for pausing a contest.
     *
     * @property contestId The unique identifier of the contest to be paused.
     */
    data class Command(
        val contestId: UUID,
        val version: Long,
    )
}

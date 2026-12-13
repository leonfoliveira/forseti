package com.forsetijudge.core.port.input.usecase.contest

import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import java.util.UUID

interface ForceStartContestUseCase {
    /**
     * Forces the start of a contest.
     *
     * @param command The command containing the contest ID to force start.
     * @return The updated Contest object after being forced to start.
     */
    fun execute(command: Command): ContestWithMembersAndProblemsResponseDTO

    /**
     * Command for forcing the start of a contest.
     *
     * @param contestId The ID of the contest to force start.
     * @param version The version of the entity the change was made from; an outdated one is refused.
     */
    data class Command(
        val contestId: UUID,
        val version: Long,
    )
}

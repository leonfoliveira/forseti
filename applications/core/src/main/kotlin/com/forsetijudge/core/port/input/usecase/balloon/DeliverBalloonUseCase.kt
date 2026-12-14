package com.forsetijudge.core.port.input.usecase.balloon

import com.forsetijudge.core.port.dto.response.balloon.BalloonResponseDTO
import java.util.UUID

interface DeliverBalloonUseCase {
    /**
     * Marks a balloon as delivered, which takes it out of the queue.
     *
     * @param command The command containing the contest ID, the balloon ID and its version.
     * @return The delivered balloon.
     */
    fun execute(command: Command): BalloonResponseDTO

    /**
     * @property contestId The ID of the contest the balloon belongs to.
     * @property balloonId The ID of the balloon to deliver.
     * @property version The version of the balloon the action was taken from.
     */
    data class Command(
        val contestId: UUID,
        val balloonId: UUID,
        val version: Long,
    )
}

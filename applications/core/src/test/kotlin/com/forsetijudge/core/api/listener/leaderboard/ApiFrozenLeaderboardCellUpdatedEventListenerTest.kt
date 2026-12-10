package com.forsetijudge.core.api.listener.leaderboard

import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.contract.ApiContract
import com.forsetijudge.core.domain.event.FrozenLeaderboardEvent
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.dto.response.leaderboard.LeaderboardResponseDTO
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.times
import org.mockito.kotlin.verify

class ApiFrozenLeaderboardCellUpdatedEventListenerTest {
    private val sseFanoutRedisMessageProducer = mock<SSEFanoutRedisMessageProducer>()
    private val listener =
        ApiFrozenLeaderboardCellUpdatedEventListener(sseFanoutRedisMessageProducer)

    private val event =
        FrozenLeaderboardEvent.CellUpdated(
            contestId = IdGenerator.getUUID(),
            cell = MockModelFactory.leaderboardCell(),
        )

    @Test
    fun `should fan out`() {
        listener.handle(event)

        val messages = argumentCaptor<SSEFanoutMessage>()
        verify(sseFanoutRedisMessageProducer, times(6)).produce(messages.capture())
        messages.allValues.forEach(ApiContract::assertSseMessage)
        val expectedRooms =
            listOf(
                "admin-dashboard-${event.contestId}",
                "auditor-dashboard-${event.contestId}",
                "judge-dashboard-${event.contestId}",
                "staff-dashboard-${event.contestId}",
                "contestant-dashboard-${event.contestId}",
                "spectator-dashboard-${event.contestId}",
            )
        assertEquals(expectedRooms, messages.allValues.map(SSEFanoutMessage::room))
        assertEquals(
            listOf(
                "FROZEN_LEADERBOARD_CELL_UPDATED",
                "FROZEN_LEADERBOARD_CELL_UPDATED",
                "FROZEN_LEADERBOARD_CELL_UPDATED",
                "FROZEN_LEADERBOARD_CELL_UPDATED",
                "FROZEN_LEADERBOARD_CELL_UPDATED",
                "FROZEN_LEADERBOARD_CELL_UPDATED",
            ),
            messages.allValues.map(SSEFanoutMessage::eventName),
        )
        assertTrue(messages.allValues[0].data is LeaderboardResponseDTO.Cell)
        assertTrue(messages.allValues[1].data is LeaderboardResponseDTO.Cell)
        assertTrue(messages.allValues[2].data is LeaderboardResponseDTO.Cell)
        assertTrue(messages.allValues[3].data is LeaderboardResponseDTO.Cell)
        assertTrue(messages.allValues[4].data is LeaderboardResponseDTO.Cell)
        assertTrue(messages.allValues[5].data is LeaderboardResponseDTO.Cell)
    }
}

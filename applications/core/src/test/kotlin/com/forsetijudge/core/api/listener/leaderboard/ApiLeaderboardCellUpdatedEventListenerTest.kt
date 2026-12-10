package com.forsetijudge.core.api.listener.leaderboard

import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.contract.ApiContract
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.dto.response.leaderboard.LeaderboardResponseDTO
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.util.IdGenerator
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class ApiLeaderboardCellUpdatedEventListenerTest {
    private val contestRepository = mock<ContestRepository>()
    private val sseFanoutRedisMessageProducer = mock<SSEFanoutRedisMessageProducer>()
    private val listener =
        ApiLeaderboardCellUpdatedEventListener(contestRepository, sseFanoutRedisMessageProducer, dateTimeUtil = TestDateTimeUtil.system())

    private val event =
        LeaderboardEvent.CellUpdated(
            contestId = IdGenerator.getUUID(),
            cell = MockModelFactory.leaderboardCell(),
        )

    @Test
    fun `should throws NotFoundException when contest does not exist`() {
        whenever(contestRepository.findById(event.contestId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            listener.handle(event)
        }
    }

    @Test
    fun `should fan out when contest is frozen`() {
        val contest = MockEntityFactory.contest(id = event.contestId, frozenAt = OffsetDateTime.now().minusHours(1))
        whenever(contestRepository.findById(event.contestId)).thenReturn(contest)

        listener.handle(event)

        val messages = argumentCaptor<SSEFanoutMessage>()
        verify(sseFanoutRedisMessageProducer, times(4)).produce(messages.capture())
        messages.allValues.forEach(ApiContract::assertSseMessage)
        val expectedRooms =
            listOf(
                "admin-dashboard-${contest.id}",
                "auditor-dashboard-${contest.id}",
                "judge-dashboard-${contest.id}",
                "staff-dashboard-${contest.id}",
            )
        assertEquals(expectedRooms, messages.allValues.map(SSEFanoutMessage::room))
        assertEquals(
            listOf(
                "LEADERBOARD_CELL_UPDATED",
                "LEADERBOARD_CELL_UPDATED",
                "LEADERBOARD_CELL_UPDATED",
                "LEADERBOARD_CELL_UPDATED",
            ),
            messages.allValues.map(SSEFanoutMessage::eventName),
        )
        assertTrue(messages.allValues[0].data is LeaderboardResponseDTO.Cell)
        assertTrue(messages.allValues[1].data is LeaderboardResponseDTO.Cell)
        assertTrue(messages.allValues[2].data is LeaderboardResponseDTO.Cell)
        assertTrue(messages.allValues[3].data is LeaderboardResponseDTO.Cell)
    }

    @Test
    fun `should fan out when contest is not frozen`() {
        val contest = MockEntityFactory.contest(id = event.contestId, frozenAt = null)
        whenever(contestRepository.findById(event.contestId)).thenReturn(contest)

        listener.handle(event)

        val messages = argumentCaptor<SSEFanoutMessage>()
        verify(sseFanoutRedisMessageProducer, times(6)).produce(messages.capture())
        messages.allValues.forEach(ApiContract::assertSseMessage)
        val expectedRooms =
            listOf(
                "admin-dashboard-${contest.id}",
                "auditor-dashboard-${contest.id}",
                "judge-dashboard-${contest.id}",
                "staff-dashboard-${contest.id}",
                "contestant-dashboard-${contest.id}",
                "spectator-dashboard-${contest.id}",
            )
        assertEquals(expectedRooms, messages.allValues.map(SSEFanoutMessage::room))
        assertEquals(
            listOf(
                "LEADERBOARD_CELL_UPDATED",
                "LEADERBOARD_CELL_UPDATED",
                "LEADERBOARD_CELL_UPDATED",
                "LEADERBOARD_CELL_UPDATED",
                "LEADERBOARD_CELL_UPDATED",
                "LEADERBOARD_CELL_UPDATED",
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

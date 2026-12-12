package com.forsetijudge.core.api.listener.contest

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSEHelper
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.contract.ApiContract
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.response.contest.toResponseDTO
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class ApiContestUpdatedEventListenerTest {
    private val contestRepository = mock<ContestRepository>()
    private val sseFanoutRedisMessageProducer = mock<SSEFanoutRedisMessageProducer>()
    private val sseHelper = mock<SSEHelper>()
    private val listener = ApiContestUpdatedEventListener(contestRepository, sseFanoutRedisMessageProducer, sseHelper)

    @Test
    fun `should throw NotFoundException when contest does not exist`() {
        val event = ContestEvent.Updated(contestId = IdGenerator.getUUID(), memberId = IdGenerator.getUUID())
        whenever(contestRepository.findById(event.contestId)).thenReturn(null)

        assertThrows<NotFoundException> {
            listener.handle(event)
        }
    }

    @Test
    fun `should produce the contest slug and updating member to all dashboard rooms`() {
        val contest = MockEntityFactory.contest(slug = "renamed-contest")
        val event = ContestEvent.Updated(contestId = contest.id, memberId = IdGenerator.getUUID())
        whenever(contestRepository.findById(event.contestId)).thenReturn(contest)

        listener.handle(event)

        val produceCaptor = argumentCaptor<SSEFanoutMessage>()
        verify(sseFanoutRedisMessageProducer, times(7)).produce(produceCaptor.capture())
        produceCaptor.allValues.forEach(ApiContract::assertSseMessage)
        val expectedRooms =
            listOf(
                SSERoomBuilder.buildAdminDashboardRoom(event.contestId),
                SSERoomBuilder.buildAuditorDashboardRoom(event.contestId),
                SSERoomBuilder.buildJudgeDashboardRoom(event.contestId),
                SSERoomBuilder.buildStaffDashboardRoom(event.contestId),
                SSERoomBuilder.buildContestantDashboardRoom(event.contestId),
                SSERoomBuilder.buildSpectatorDashboardRoom(event.contestId),
            )
        val dashboardMessages = produceCaptor.allValues.dropLast(1)
        assertEquals(expectedRooms, dashboardMessages.map { it.room })
        dashboardMessages.forEach { message ->
            assertEquals(SSE.CONTEST_UPDATED.name, message.eventName)
            assertEquals(mapOf("slug" to "renamed-contest", "memberId" to event.memberId), message.data)
        }
        val waitingMessage = produceCaptor.lastValue
        assertEquals(SSERoomBuilder.buildContestWaitingRoom(event.contestId), waitingMessage.room)
        assertEquals(SSE.CONTEST_UPDATED.name, waitingMessage.eventName)
        assertEquals(contest.toResponseDTO(), waitingMessage.data)
        verify(sseHelper, never()).completeAll(SSERoomBuilder.buildSpectatorDashboardRoom(event.contestId))
    }

    @Test
    fun `should complete spectator dashboard room when spectators are disabled`() {
        val contest = MockEntityFactory.contest()
        contest.settings.isSpectatorEnabled = false
        val event = ContestEvent.Updated(contestId = contest.id, memberId = IdGenerator.getUUID())
        whenever(contestRepository.findById(event.contestId)).thenReturn(contest)

        listener.handle(event)

        verify(sseHelper).completeAll(SSERoomBuilder.buildSpectatorDashboardRoom(event.contestId))
    }
}

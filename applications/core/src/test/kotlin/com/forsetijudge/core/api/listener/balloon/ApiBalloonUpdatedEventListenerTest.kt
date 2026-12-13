package com.forsetijudge.core.api.listener.balloon

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.contract.ApiContract
import com.forsetijudge.core.domain.event.BalloonEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.response.balloon.toResponseDTO
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class ApiBalloonUpdatedEventListenerTest {
    private val balloonRepository = mock<BalloonRepository>()
    private val sseFanoutRedisMessageProducer = mock<SSEFanoutRedisMessageProducer>()
    private val listener = ApiBalloonUpdatedEventListener(balloonRepository, sseFanoutRedisMessageProducer)

    @Test
    fun `throws when the balloon does not exist`() {
        val event = BalloonEvent.Updated(balloonId = IdGenerator.getUUID())

        assertThrows<NotFoundException> { listener.handle(event) }
    }

    @Test
    fun `sends the balloon to the admin, staff and auditor dashboards only`() {
        val balloon = MockEntityFactory.balloon()
        whenever(balloonRepository.findById(balloon.id)).thenReturn(balloon)

        listener.handle(BalloonEvent.Updated(balloonId = balloon.id))

        val captor = argumentCaptor<SSEFanoutMessage>()
        verify(sseFanoutRedisMessageProducer, times(3)).produce(captor.capture())
        captor.allValues.forEach(ApiContract::assertSseMessage)
        assertEquals(
            listOf(
                SSERoomBuilder.buildAdminDashboardRoom(balloon.contest.id),
                SSERoomBuilder.buildStaffDashboardRoom(balloon.contest.id),
                SSERoomBuilder.buildAuditorDashboardRoom(balloon.contest.id),
            ),
            captor.allValues.map { it.room },
        )
        captor.allValues.forEach {
            assertEquals(SSE.BALLOON_UPDATED.name, it.eventName)
            assertEquals(balloon.toResponseDTO(), it.data)
        }
    }
}

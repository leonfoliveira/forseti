package com.forsetijudge.core.api.listener.contest

import com.forsetijudge.core.api.http.sse.SSE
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
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class ApiContestForceStartedEventListenerTest {
    private val contestRepository = mock<ContestRepository>()
    private val sseFanoutRedisMessageProducer = mock<SSEFanoutRedisMessageProducer>()
    private val listener = ApiContestForceStartedEventListener(contestRepository, sseFanoutRedisMessageProducer)

    @Test
    fun `should throw NotFoundException when contest does not exist`() {
        val event = ContestEvent.ForceStarted(contestId = IdGenerator.getUUID(), memberId = IdGenerator.getUUID())
        whenever(contestRepository.findById(event.contestId)).thenReturn(null)

        assertThrows<NotFoundException> {
            listener.handle(event)
        }
    }

    @Test
    fun `should produce the contest to the waiting room`() {
        val contest = MockEntityFactory.contest()
        val event = ContestEvent.ForceStarted(contestId = contest.id, memberId = IdGenerator.getUUID())
        whenever(contestRepository.findById(event.contestId)).thenReturn(contest)

        listener.handle(event)

        val produceCaptor = argumentCaptor<SSEFanoutMessage>()
        verify(sseFanoutRedisMessageProducer).produce(produceCaptor.capture())
        ApiContract.assertSseMessage(produceCaptor.firstValue)
        assertEquals(SSERoomBuilder.buildContestWaitingRoom(event.contestId), produceCaptor.firstValue.room)
        assertEquals(SSE.CONTEST_FORCE_STARTED.name, produceCaptor.firstValue.eventName)
        assertEquals(contest.toResponseDTO(), produceCaptor.firstValue.data)
    }
}

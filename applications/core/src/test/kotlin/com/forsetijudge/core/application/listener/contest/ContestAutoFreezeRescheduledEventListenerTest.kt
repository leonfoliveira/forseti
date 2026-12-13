package com.forsetijudge.core.application.listener.contest

import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.inOrder
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import java.time.OffsetDateTime
import java.util.UUID

class ContestAutoFreezeRescheduledEventListenerTest {
    private val autoFreezeQueueProducer = mock<AutoFreezeQueueProducer>()
    private val listener = ContestAutoFreezeRescheduledEventListener(autoFreezeQueueProducer)

    @Test
    fun `replaces the scheduled freeze with the new freeze time`() {
        val contestId = UUID.randomUUID()
        val autoFreezeAt = OffsetDateTime.now().plusHours(1)

        listener.handle(ContestEvent.AutoFreezeRescheduled(contestId, autoFreezeAt))

        val order = inOrder(autoFreezeQueueProducer)
        order.verify(autoFreezeQueueProducer).cancel(contestId)
        order.verify(autoFreezeQueueProducer).produce(AutoFreezeQueueProducer.Message(contestId), autoFreezeAt)
    }

    @Test
    fun `only cancels the scheduled freeze when the freeze time was removed`() {
        val contestId = UUID.randomUUID()

        listener.handle(ContestEvent.AutoFreezeRescheduled(contestId, null))

        verify(autoFreezeQueueProducer).cancel(contestId)
        verify(autoFreezeQueueProducer, never()).produce(any(), any())
    }
}

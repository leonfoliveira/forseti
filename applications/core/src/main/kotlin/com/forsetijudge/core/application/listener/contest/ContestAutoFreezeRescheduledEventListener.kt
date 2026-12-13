package com.forsetijudge.core.application.listener.contest

import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Replaces the scheduled freeze of a contest once its update commits, so a failed update never changes the schedule.
 */
@Component
@Suppress("unused")
class ContestAutoFreezeRescheduledEventListener(
    private val autoFreezeQueueProducer: AutoFreezeQueueProducer,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    fun handle(event: ContestEvent.AutoFreezeRescheduled) {
        logger.info("Rescheduling auto freeze of contest with id: ${event.contestId} to: ${event.autoFreezeAt}")

        autoFreezeQueueProducer.cancel(event.contestId)
        if (event.autoFreezeAt != null) {
            autoFreezeQueueProducer.produce(
                AutoFreezeQueueProducer.Message(contestId = event.contestId),
                event.autoFreezeAt,
            )
        }
    }
}

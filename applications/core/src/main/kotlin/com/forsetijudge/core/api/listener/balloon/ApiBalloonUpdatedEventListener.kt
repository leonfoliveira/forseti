package com.forsetijudge.core.api.listener.balloon

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.domain.event.BalloonEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.balloon.toResponseDTO
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Sends the balloon to the dashboards that show the balloon queue. Balloons show live verdicts, so they never go to
 * contestants or spectators.
 */
@Component
@Suppress("unused")
class ApiBalloonUpdatedEventListener(
    private val balloonRepository: BalloonRepository,
    private val sseFanoutRedisMessageProducer: SSEFanoutRedisMessageProducer,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: BalloonEvent.Updated) {
        logger.info("Handling balloon updated event for balloon with id: ${event.balloonId}")

        val balloon =
            balloonRepository.findById(event.balloonId)
                ?: throw NotFoundException("Could not find balloon with id: ${event.balloonId}")
        val contestId = balloon.contest.id
        val data = balloon.toResponseDTO()

        listOf(
            SSERoomBuilder.buildAdminDashboardRoom(contestId),
            SSERoomBuilder.buildStaffDashboardRoom(contestId),
            SSERoomBuilder.buildAuditorDashboardRoom(contestId),
        ).forEach { room ->
            sseFanoutRedisMessageProducer.produce(
                SSEFanoutMessage(room = room, eventName = SSE.BALLOON_UPDATED.name, data = data),
            )
        }
    }
}

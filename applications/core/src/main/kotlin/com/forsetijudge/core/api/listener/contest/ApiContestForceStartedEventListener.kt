package com.forsetijudge.core.api.listener.contest

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.contest.toResponseDTO
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Tells the waiting page that the contest was force started, so the people waiting on it enter the contest right away
 * instead of waiting for the original start time.
 */
@Component
@Suppress("unused")
class ApiContestForceStartedEventListener(
    private val contestRepository: ContestRepository,
    private val sseFanoutRedisMessageProducer: SSEFanoutRedisMessageProducer,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: ContestEvent.ForceStarted) {
        logger.info("Handling contest force started event for contest with id: ${event.contestId}")

        val contest =
            contestRepository.findById(event.contestId)
                ?: throw NotFoundException("Could not find contest with id ${event.contestId}")

        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildContestWaitingRoom(event.contestId),
                eventName = SSE.CONTEST_FORCE_STARTED.name,
                data = contest.toResponseDTO(),
            ),
        )
    }
}

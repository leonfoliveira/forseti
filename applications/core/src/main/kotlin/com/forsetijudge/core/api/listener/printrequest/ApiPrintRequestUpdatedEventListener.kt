package com.forsetijudge.core.api.listener.printrequest

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.domain.event.PrintRequestEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.printrequest.toResponseDTO
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

@Component
@Suppress("unused")
class ApiPrintRequestUpdatedEventListener(
    private val printRequestRepository: PrintRequestRepository,
    private val sseFanoutRedisMessageProducer: SSEFanoutRedisMessageProducer,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: PrintRequestEvent.Updated) {
        logger.info("Handling print request updated event for print request with id: ${event.printRequestId}")

        val printRequest =
            printRequestRepository.findById(event.printRequestId)
                ?: throw NotFoundException("Could not find print request with id: ${event.printRequestId}")
        val member = printRequest.member
        val contestId = printRequest.contest.id

        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildAdminDashboardRoom(contestId),
                eventName = SSE.PRINT_REQUEST_UPDATED.name,
                data = printRequest.toResponseDTO(),
            ),
        )
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildAuditorDashboardRoom(contestId),
                eventName = SSE.PRINT_REQUEST_UPDATED.name,
                data = printRequest.toResponseDTO(),
            ),
        )
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildStaffDashboardRoom(contestId),
                eventName = SSE.PRINT_REQUEST_UPDATED.name,
                data = printRequest.toResponseDTO(),
            ),
        )
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildMemberPrivateRoom(member.id),
                eventName = SSE.PRINT_REQUEST_UPDATED.name,
                data = printRequest.toResponseDTO(),
            ),
        )
    }
}

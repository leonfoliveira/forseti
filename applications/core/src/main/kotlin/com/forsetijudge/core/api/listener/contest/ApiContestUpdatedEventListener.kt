package com.forsetijudge.core.api.listener.contest

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSEHelper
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
 * Tells every dashboard that the contest changed. The payload only carries the current slug, which may be new, and the
 * member who made the change: dashboards reload the contest instead of patching their state, since an update can change
 * members, problems and settings at once. The waiting room, open to everyone, receives the public contest instead.
 */
@Component
@Suppress("unused")
class ApiContestUpdatedEventListener(
    private val contestRepository: ContestRepository,
    private val sseFanoutRedisMessageProducer: SSEFanoutRedisMessageProducer,
    private val sseHelper: SSEHelper,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: ContestEvent.Updated) {
        logger.info("Handling contest updated event for contest with id: ${event.contestId}")

        val contest =
            contestRepository.findById(event.contestId)
                ?: throw NotFoundException("Could not find contest with id ${event.contestId}")
        val payload =
            mapOf(
                "slug" to contest.slug,
                "memberId" to event.memberId,
            )

        listOf(
            SSERoomBuilder.buildAdminDashboardRoom(event.contestId),
            SSERoomBuilder.buildAuditorDashboardRoom(event.contestId),
            SSERoomBuilder.buildJudgeDashboardRoom(event.contestId),
            SSERoomBuilder.buildStaffDashboardRoom(event.contestId),
            SSERoomBuilder.buildContestantDashboardRoom(event.contestId),
            SSERoomBuilder.buildSpectatorDashboardRoom(event.contestId),
        ).forEach { room ->
            sseFanoutRedisMessageProducer.produce(
                SSEFanoutMessage(
                    room = room,
                    eventName = SSE.CONTEST_UPDATED.name,
                    data = payload,
                ),
            )
        }

        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildContestWaitingRoom(event.contestId),
                eventName = SSE.CONTEST_UPDATED.name,
                data = contest.toResponseDTO(),
            ),
        )

        if (!contest.settings.isSpectatorEnabled) {
            sseHelper.completeAll(SSERoomBuilder.buildSpectatorDashboardRoom(event.contestId))
        }
    }
}

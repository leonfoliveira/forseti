package com.forsetijudge.core.api.listener.leaderboard

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.leaderboard.toResponseDTO
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

@Component
@Suppress("unused")
class ApiLeaderboardCellUpdatedEventListener(
    private val contestRepository: ContestRepository,
    private val sseFanoutRedisMessageProducer: SSEFanoutRedisMessageProducer,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: LeaderboardEvent.CellUpdated) {
        logger.info(
            "Handling leaderboard cell updated event for member with id: ${event.leaderboardCell.memberId}, problem with id: ${event.leaderboardCell.problemId}",
        )

        val contest =
            contestRepository.findByIdNullable(event.contestId)
                ?: throw NotFoundException("Could not find contest with id: ${event.contestId}")

        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildAdminDashboardRoom(event.contestId),
                eventName = SSE.LEADERBOARD_CELL_UPDATED.name,
                data = event.leaderboardCell.toResponseDTO(),
            ),
        )
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildJudgeDashboardRoom(event.contestId),
                eventName = SSE.LEADERBOARD_CELL_UPDATED.name,
                data = event.leaderboardCell.toResponseDTO(),
            ),
        )
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildStaffDashboardRoom(event.contestId),
                eventName = SSE.LEADERBOARD_CELL_UPDATED.name,
                data = event.leaderboardCell.toResponseDTO(),
            ),
        )
        if (!contest.isFrozen()) {
            sseFanoutRedisMessageProducer.produce(
                SSEFanoutMessage(
                    room = SSERoomBuilder.buildContestantDashboardRoom(event.contestId),
                    eventName = SSE.LEADERBOARD_CELL_UPDATED.name,
                    data = event.leaderboardCell.toResponseDTO(),
                ),
            )
            sseFanoutRedisMessageProducer.produce(
                SSEFanoutMessage(
                    room = SSERoomBuilder.buildSpectatorDashboardRoom(event.contestId),
                    eventName = SSE.LEADERBOARD_CELL_UPDATED.name,
                    data = event.leaderboardCell.toResponseDTO(),
                ),
            )
        }
    }
}

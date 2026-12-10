package com.forsetijudge.core.api.listener.submission

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.submission.toResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeResponseDTO
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

@Component
@Suppress("unused")
class ApiSubmissionUpdatedEventListener(
    private val submissionRepository: SubmissionRepository,
    private val executionRepository: ExecutionRepository,
    private val sseFanoutRedisMessageProducer: SSEFanoutRedisMessageProducer,
    private val dateTimeUtil: DateTimeUtil,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.Updated) {
        logger.info("Handling submission updated event for submission with id: ${event.submissionId}")

        val submission =
            submissionRepository.findById(event.submissionId)
                ?: throw NotFoundException("Could not find submission with id: ${event.submissionId}")
        val submissionWithCodeAndExecutions =
            submission.toWithCodeAndExecutionResponseDTO(executionRepository.findAllBySubmissionId(submission.id))
        val contest = submission.contest

        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildAdminDashboardRoom(submission.contest.id),
                eventName = SSE.SUBMISSION_UPDATED.name,
                data = submissionWithCodeAndExecutions,
            ),
        )
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildAuditorDashboardRoom(submission.contest.id),
                eventName = SSE.SUBMISSION_UPDATED.name,
                data = submissionWithCodeAndExecutions,
            ),
        )
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildJudgeDashboardRoom(submission.contest.id),
                eventName = SSE.SUBMISSION_UPDATED.name,
                data = submissionWithCodeAndExecutions,
            ),
        )
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildStaffDashboardRoom(submission.contest.id),
                eventName = SSE.SUBMISSION_UPDATED.name,
                data = submission.toWithCodeResponseDTO(),
            ),
        )
        if (!contest.isFrozen(dateTimeUtil.now())) {
            sseFanoutRedisMessageProducer.produce(
                SSEFanoutMessage(
                    room = SSERoomBuilder.buildContestantDashboardRoom(submission.contest.id),
                    eventName = SSE.SUBMISSION_UPDATED.name,
                    data = submission.toResponseDTO(),
                ),
            )
            sseFanoutRedisMessageProducer.produce(
                SSEFanoutMessage(
                    room = SSERoomBuilder.buildSpectatorDashboardRoom(submission.contest.id),
                    eventName = SSE.SUBMISSION_UPDATED.name,
                    data = submission.toResponseDTO(),
                ),
            )
        }
        sseFanoutRedisMessageProducer.produce(
            SSEFanoutMessage(
                room = SSERoomBuilder.buildMemberPrivateRoom(submission.member.id),
                eventName = SSE.SUBMISSION_UPDATED.name,
                data = submission.toWithCodeResponseDTO(),
            ),
        )
    }
}

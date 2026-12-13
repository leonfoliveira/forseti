package com.forsetijudge.core.api.listener.submission

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.response.submission.toResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeResponseDTO

/**
 * Sends SUBMISSION_UPDATED for a submission to every room that sees it, each with the data its role may see.
 * Contestants and spectators receive it only outside a freeze; the submitter always receives it in their private room.
 *
 * @param submission The updated submission.
 * @param executions The executions of the submission.
 * @param isFrozen Whether the contest is frozen now.
 */
internal fun SSEFanoutRedisMessageProducer.produceSubmissionUpdated(
    submission: Submission,
    executions: List<Execution>,
    isFrozen: Boolean,
) {
    val contestId = submission.contest.id
    val submissionWithCodeAndExecutions = submission.toWithCodeAndExecutionResponseDTO(executions)

    listOf(
        SSERoomBuilder.buildAdminDashboardRoom(contestId),
        SSERoomBuilder.buildAuditorDashboardRoom(contestId),
        SSERoomBuilder.buildJudgeDashboardRoom(contestId),
    ).forEach { room ->
        produce(SSEFanoutMessage(room = room, eventName = SSE.SUBMISSION_UPDATED.name, data = submissionWithCodeAndExecutions))
    }
    produce(
        SSEFanoutMessage(
            room = SSERoomBuilder.buildStaffDashboardRoom(contestId),
            eventName = SSE.SUBMISSION_UPDATED.name,
            data = submission.toWithCodeResponseDTO(),
        ),
    )
    if (!isFrozen) {
        listOf(
            SSERoomBuilder.buildContestantDashboardRoom(contestId),
            SSERoomBuilder.buildSpectatorDashboardRoom(contestId),
        ).forEach { room ->
            produce(SSEFanoutMessage(room = room, eventName = SSE.SUBMISSION_UPDATED.name, data = submission.toResponseDTO()))
        }
    }
    produce(
        SSEFanoutMessage(
            room = SSERoomBuilder.buildMemberPrivateRoom(submission.member.id),
            eventName = SSE.SUBMISSION_UPDATED.name,
            data = submission.toWithCodeResponseDTO(),
        ),
    )
}

package com.forsetijudge.core.api.listener.contest

import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardBuilder
import com.forsetijudge.core.contract.ApiContract
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.dto.response.contest.toResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.dto.response.leaderboard.toResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeResponseDTO
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class ApiContestUnfrozenEventListenerTest {
    private val contestRepository = mock<ContestRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val executionRepository = mock<ExecutionRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val problemRepository = mock<ProblemRepository>()
    private val leaderboardBuilder = mock<LeaderboardBuilder>()
    private val sseFanoutRedisMessageProducer = mock<SSEFanoutRedisMessageProducer>()
    private val listener =
        ApiContestUnfrozenEventListener(
            contestRepository = contestRepository,
            submissionRepository = submissionRepository,
            executionRepository = executionRepository,
            memberRepository = memberRepository,
            problemRepository = problemRepository,
            leaderboardBuilder = leaderboardBuilder,
            sseFanoutRedisMessageProducer = sseFanoutRedisMessageProducer,
        )

    @Test
    fun `should throw NotFoundException when contest does not exist`() {
        val event = ContestEvent.Unfrozen(contestId = IdGenerator.getUUID(), frozenAt = OffsetDateTime.now())
        whenever(contestRepository.findById(event.contestId)).thenReturn(null)

        assertThrows<NotFoundException> {
            listener.handle(event)
        }
    }

    @Test
    fun `should produce SSEFanoutMessage for all dashboard rooms when contest is frozen`() {
        val freezeAt = OffsetDateTime.now()
        val contest = MockEntityFactory.contest()
        val leaderboard = MockModelFactory.leaderboard()
        val frozenSubmissions = listOf(MockEntityFactory.submission())
        val event = ContestEvent.Unfrozen(contestId = contest.id, frozenAt = freezeAt)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(leaderboardBuilder.refresh(contest, false)).thenReturn(leaderboard)
        whenever(submissionRepository.findAllByContestAndUpdatedAtAfter(contest.id, freezeAt)).thenReturn(
            frozenSubmissions,
        )
        val contestMembers = listOf(MockEntityFactory.member(contest = contest))
        val contestProblems = listOf(MockEntityFactory.problem(contest = contest))
        whenever(memberRepository.findAllByContestId(contest.id)).thenReturn(contestMembers)
        whenever(problemRepository.findAllByContestId(contest.id)).thenReturn(contestProblems)
        val executions = listOf(MockEntityFactory.execution(submission = frozenSubmissions.first()))
        whenever(executionRepository.findAllBySubmissionIdIn(frozenSubmissions.map { it.id })).thenReturn(executions)

        listener.handle(event)

        val produceCaptor = argumentCaptor<SSEFanoutMessage>()
        verify(sseFanoutRedisMessageProducer, times(6)).produce(produceCaptor.capture())
        produceCaptor.allValues.forEach(ApiContract::assertSseMessage)
        val expected =
            listOf(
                listOf(
                    SSERoomBuilder.buildAdminDashboardRoom(event.contestId),
                    mapOf(
                        "contest" to contest.toWithMembersAndProblemsResponseDTO(contestMembers, contestProblems),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to frozenSubmissions.map { it.toWithCodeAndExecutionResponseDTO(executions) },
                    ),
                ),
                listOf(
                    SSERoomBuilder.buildAuditorDashboardRoom(event.contestId),
                    mapOf(
                        "contest" to contest.toResponseDTO(),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to frozenSubmissions.map { it.toWithCodeAndExecutionResponseDTO(executions) },
                    ),
                ),
                listOf(
                    SSERoomBuilder.buildJudgeDashboardRoom(event.contestId),
                    mapOf(
                        "contest" to contest.toWithMembersAndProblemsResponseDTO(contestMembers, contestProblems),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to frozenSubmissions.map { it.toWithCodeAndExecutionResponseDTO(executions) },
                    ),
                ),
                listOf(
                    SSERoomBuilder.buildStaffDashboardRoom(event.contestId),
                    mapOf(
                        "contest" to contest.toResponseDTO(),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to frozenSubmissions.map { it.toWithCodeResponseDTO() },
                    ),
                ),
                listOf(
                    SSERoomBuilder.buildContestantDashboardRoom(event.contestId),
                    mapOf(
                        "contest" to contest.toResponseDTO(),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to frozenSubmissions.map { it.toResponseDTO() },
                    ),
                ),
                listOf(
                    SSERoomBuilder.buildSpectatorDashboardRoom(event.contestId),
                    mapOf(
                        "contest" to contest.toResponseDTO(),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to frozenSubmissions.map { it.toResponseDTO() },
                    ),
                ),
            )
        produceCaptor.allValues.forEachIndexed { index, message ->
            assertEquals(expected[index][0], message.room)
            assertEquals(SSE.CONTEST_UNFROZEN.name, message.eventName)
            assertEquals(expected[index][1], message.data)
        }
    }
}

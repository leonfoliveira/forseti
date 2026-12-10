package com.forsetijudge.core.api.listener.submission

import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.contract.ApiContract
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.response.submission.SubmissionResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeResponseDTO
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime
import java.util.UUID

class ApiSubmissionUpdatedEventListenerTest {
    private val submissions = mock<SubmissionRepository>()
    private val executions = mock<ExecutionRepository>()
    private val producer = mock<SSEFanoutRedisMessageProducer>()
    private val listener = ApiSubmissionUpdatedEventListener(submissions, executions, producer, dateTimeUtil = TestDateTimeUtil.system())

    @Test
    fun `fans out submission and leaderboard update and caches recomputed cell`() {
        val startAt = OffsetDateTime.now().minusHours(1)
        val contest = MockEntityFactory.contest(startAt = startAt)
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission =
            MockEntityFactory.submission(
                member = member,
                problem = problem,
                createdAt = startAt.plusMinutes(15),
                answer = Submission.Answer.ACCEPTED,
            )
        val memberSubmissions = listOf(submission)
        whenever(submissions.findById(submission.id)).thenReturn(submission)
        whenever(
            submissions.findAllByMemberIdAndProblemId(
                memberId = member.id,
                problemId = problem.id,
            ),
        ).thenReturn(memberSubmissions)
        val execution = MockEntityFactory.execution(submission = submission)
        whenever(executions.findAllBySubmissionId(submission.id)).thenReturn(listOf(execution))

        listener.handle(SubmissionEvent.Updated(submission.id))

        val messages = argumentCaptor<SSEFanoutMessage>()
        verify(producer, times(7)).produce(messages.capture())
        messages.allValues.forEach(ApiContract::assertSseMessage)
        val expectedRooms =
            listOf(
                "admin-dashboard-${contest.id}",
                "auditor-dashboard-${contest.id}",
                "judge-dashboard-${contest.id}",
                "staff-dashboard-${contest.id}",
                "contestant-dashboard-${contest.id}",
                "spectator-dashboard-${contest.id}",
                "member-private-${member.id}",
            )
        assertEquals(expectedRooms, messages.allValues.map(SSEFanoutMessage::room))
        assertEquals(
            listOf(
                "SUBMISSION_UPDATED",
                "SUBMISSION_UPDATED",
                "SUBMISSION_UPDATED",
                "SUBMISSION_UPDATED",
                "SUBMISSION_UPDATED",
                "SUBMISSION_UPDATED",
                "SUBMISSION_UPDATED",
            ),
            messages.allValues.map(SSEFanoutMessage::eventName),
        )
        assertTrue(messages.allValues[0].data is SubmissionWithCodeAndExecutionsResponseDTO)
        assertTrue(messages.allValues[1].data is SubmissionWithCodeAndExecutionsResponseDTO)
        assertTrue(messages.allValues[2].data is SubmissionWithCodeAndExecutionsResponseDTO)
        assertTrue(messages.allValues[3].data is SubmissionWithCodeResponseDTO)
        assertTrue(messages.allValues[4].data is SubmissionResponseDTO)
        assertTrue(messages.allValues[5].data is SubmissionResponseDTO)
        assertTrue(messages.allValues[6].data is SubmissionWithCodeResponseDTO)
        assertEquals(
            listOf(execution.id.toString()),
            (messages.allValues[0].data as SubmissionWithCodeAndExecutionsResponseDTO).executions.map { it.id },
        )
    }

    @Test
    fun `throws for missing submission without fanout or cache update`() {
        val submissionId = UUID.randomUUID()
        whenever(submissions.findById(submissionId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            listener.handle(SubmissionEvent.Updated(submissionId))
        }

        verify(producer, never()).produce(any())
    }
}

package com.forsetijudge.core.api.listener.submission

import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutRedisMessageProducer
import com.forsetijudge.core.contract.ApiContract
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class ApiSubmissionBulkResubmittedEventListenerTest {
    private val submissions = mock<SubmissionRepository>()
    private val executions = mock<ExecutionRepository>()
    private val producer = mock<SSEFanoutRedisMessageProducer>()
    private val listener =
        ApiSubmissionBulkResubmittedEventListener(submissions, executions, producer, dateTimeUtil = TestDateTimeUtil.system())

    @Test
    fun `sends every resubmitted submission as updated with its own executions`() {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val first = MockEntityFactory.submission(member = member, problem = problem, status = Submission.Status.JUDGING, answer = null)
        val second = MockEntityFactory.submission(member = member, problem = problem, status = Submission.Status.JUDGING, answer = null)
        val ids = listOf(first.id, second.id)
        val execution = MockEntityFactory.execution(submission = second)
        whenever(submissions.findAllByIdIn(ids)).thenReturn(listOf(first, second))
        whenever(executions.findAllBySubmissionIdIn(ids)).thenReturn(listOf(execution))

        listener.handle(SubmissionEvent.BulkResubmitted(contest.id, ids))

        val messages = argumentCaptor<SSEFanoutMessage>()
        verify(producer, times(14)).produce(messages.capture())
        messages.allValues.forEach(ApiContract::assertSseMessage)
        assertEquals(setOf("SUBMISSION_UPDATED"), messages.allValues.map { it.eventName }.toSet())
        val adminMessages = messages.allValues.filter { it.room == "admin-dashboard-${contest.id}" }
        assertEquals(
            listOf(first.id to emptyList(), second.id to listOf(execution.id.toString())),
            adminMessages.map {
                val data = it.data as SubmissionWithCodeAndExecutionsResponseDTO
                data.id to data.executions.map { execution -> execution.id }
            },
        )
    }

    @Test
    fun `does not send resubmitted submissions to contestants and spectators while frozen`() {
        val contest = MockEntityFactory.contest(frozenAt = OffsetDateTime.now().minusMinutes(1))
        val submission =
            MockEntityFactory.submission(
                member = MockEntityFactory.member(contest = contest),
                problem = MockEntityFactory.problem(contest = contest),
            )
        whenever(submissions.findAllByIdIn(listOf(submission.id))).thenReturn(listOf(submission))
        whenever(executions.findAllBySubmissionIdIn(listOf(submission.id))).thenReturn(emptyList())

        listener.handle(SubmissionEvent.BulkResubmitted(contest.id, listOf(submission.id)))

        val messages = argumentCaptor<SSEFanoutMessage>()
        verify(producer, times(5)).produce(messages.capture())
        assertEquals(
            emptyList<String>(),
            messages.allValues.map { it.room }.filter { it.startsWith("contestant-") || it.startsWith("spectator-") },
        )
    }
}

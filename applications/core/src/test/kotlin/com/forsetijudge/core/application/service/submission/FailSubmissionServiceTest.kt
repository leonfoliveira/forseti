package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.MetricsCollector
import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.FailSubmissionUseCase
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import java.time.OffsetDateTime
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class FailSubmissionServiceTest {
    private val submissions = mock<SubmissionRepository>()
    private val frozenSubmissions = mock<FrozenSubmissionRepository>()
    private val events = mock<BusinessEventPublisher>()
    private val metricsCollector = mock<MetricsCollector>()
    private val service = FailSubmissionService(submissions, frozenSubmissions, events, metricsCollector)

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `marks judging submission as failed`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest(frozenAt = if (isFrozen) OffsetDateTime.now().minusHours(1) else null)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission =
            MockEntityFactory.submission(status = Submission.Status.JUDGING, answer = null, problem = problem)
        whenever(submissions.findByIdNullable(submission.id)).thenReturn(submission)

        service.execute(FailSubmissionUseCase.Command(submission.id))

        assertEquals(Submission.Status.FAILED, submission.status)
        verify(submissions).saveAndFlush(submission)
        if (!isFrozen) {
            verify(frozenSubmissions).saveAndFlush(any<FrozenSubmission>())
        } else {
            verify(frozenSubmissions, never()).saveAndFlush(any())
        }
        verify(events).publish(SubmissionEvent.Created(submission.id))
    }

    @Test
    fun `does nothing if submission is not judging and errors when missing`() {
        val judged = MockEntityFactory.submission(status = Submission.Status.JUDGED)
        whenever(submissions.findByIdNullable(judged.id)).thenReturn(judged)
        service.execute(FailSubmissionUseCase.Command(judged.id))
        verify(submissions, never()).saveAndFlush(any())
        verify(events, never()).publish(any())

        val missingId = java.util.UUID.randomUUID()
        whenever(submissions.findByIdNullable(missingId)).thenReturn(null)
        assertThrows(NotFoundException::class.java) {
            service.execute(FailSubmissionUseCase.Command(missingId))
        }
    }
}

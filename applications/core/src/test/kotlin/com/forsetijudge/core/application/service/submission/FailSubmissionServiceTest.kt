package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.MetricsCollector
import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.FailSubmissionUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.doAnswer
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime
import java.util.UUID

class FailSubmissionServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val metricsCollector = mock<MetricsCollector>()
    private val service =
        FailSubmissionService(
            contestRepository,
            submissionRepository,
            frozenSubmissionRepository,
            businessEventPublisher,
            metricsCollector,
            dateTimeUtil = TestDateTimeUtil.system(),
        )

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `marks judging submission as failed`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest(frozenAt = if (isFrozen) OffsetDateTime.now().minusHours(1) else null)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission =
            MockEntityFactory.submission(status = Submission.Status.JUDGING, answer = null, problem = problem)
        whenever(submissionRepository.findById(submission.id)).thenReturn(submission)

        service.execute(FailSubmissionUseCase.Command(submission.id, submission.judgingId))

        assertEquals(Submission.Status.FAILED, submission.status)
        verify(submissionRepository).save(submission)
        verify(businessEventPublisher).publish(SubmissionEvent.Updated(submission.id))
        // Created would enqueue the submission to the autojudge again and announce it as a new submission
        verify(businessEventPublisher, never()).publish(any<SubmissionEvent.Created>())
        verify(contestRepository).lockForShare(contest)
        if (!isFrozen) {
            verify(frozenSubmissionRepository).save(any<FrozenSubmission>())
            verify(businessEventPublisher).publish(FrozenSubmissionEvent.Updated(submission.id))
        } else {
            verify(frozenSubmissionRepository, never()).save(any<FrozenSubmission>())
            verify(businessEventPublisher, never()).publish(any<FrozenSubmissionEvent.Updated>())
        }
    }

    @Test
    fun `does not copy the failure when a freeze commits before the shared lock is acquired`() {
        val contest = MockEntityFactory.contest(frozenAt = null)
        val submission =
            MockEntityFactory.submission(
                status = Submission.Status.JUDGING,
                answer = null,
                problem = MockEntityFactory.problem(contest = contest),
            )
        whenever(submissionRepository.findById(submission.id)).thenReturn(submission)
        // The re-read returns the freeze committed while this transaction waited for the lock
        doAnswer { contest.frozenAt = OffsetDateTime.now().minusSeconds(1) }.whenever(contestRepository).lockForShare(contest)

        service.execute(FailSubmissionUseCase.Command(submission.id, submission.judgingId))

        verify(frozenSubmissionRepository, never()).save(any<FrozenSubmission>())
        verify(businessEventPublisher, never()).publish(any<FrozenSubmissionEvent.Updated>())
    }

    @Test
    fun `does nothing if submission is not judging and errors when missing`() {
        val judged = MockEntityFactory.submission(status = Submission.Status.JUDGED)
        whenever(submissionRepository.findById(judged.id)).thenReturn(judged)
        service.execute(FailSubmissionUseCase.Command(judged.id, judged.judgingId))
        verify(submissionRepository, never()).save(any())
        verify(businessEventPublisher, never()).publish(any())

        val missingId = UUID.randomUUID()
        whenever(submissionRepository.findById(missingId)).thenReturn(null)
        assertThrows(NotFoundException::class.java) {
            service.execute(FailSubmissionUseCase.Command(missingId, UUID.randomUUID()))
        }
    }

    @Test
    fun `ignores the failure of an earlier judging attempt`() {
        val submission = MockEntityFactory.submission(status = Submission.Status.JUDGING, answer = null)
        whenever(submissionRepository.findById(submission.id)).thenReturn(submission)

        service.execute(FailSubmissionUseCase.Command(submission.id, UUID.randomUUID()))

        assertEquals(Submission.Status.JUDGING, submission.status)
        verify(submissionRepository, never()).save(any())
    }
}

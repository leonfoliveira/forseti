package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.MetricsCollector
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.JudgeSubmissionUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class JudgeSubmissionAnswerServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val executionRepository = mock<ExecutionRepository>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val metricsCollector = mock<MetricsCollector>()
    private val service =
        JudgeSubmissionAnswerService(
            contestRepository,
            submissionRepository,
            frozenSubmissionRepository,
            executionRepository,
            businessEventPublisher,
            metricsCollector,
            dateTimeUtil = TestDateTimeUtil.system(),
        )

    val command =
        JudgeSubmissionUseCase.Command(
            submissionId = MockEntityFactory.submission().id,
            answer = Submission.Answer.ACCEPTED,
            totalTestCases = 10,
            approvedTestCases = 10,
            maxCpuTimeMs = 1000L,
            maxClockTimeMs = 2000L,
            maxPeakMemoryKb = 3000L,
            outputId = MockEntityFactory.attachment().id,
        )

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `judges a pending submission and publishes update`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest(frozenAt = if (isFrozen) OffsetDateTime.now() else null)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission =
            MockEntityFactory.submission(status = Submission.Status.JUDGING, answer = null, problem = problem)
        whenever(submissionRepository.findById(command.submissionId)).thenReturn(submission)

        service.execute(command)

        assertEquals(Submission.Status.JUDGED, submission.status)
        assertEquals(Submission.Answer.ACCEPTED, submission.answer)
        verify(submissionRepository).save(submission)
        verify(businessEventPublisher).publish(SubmissionEvent.Updated(submission.id))
        verify(contestRepository).lockForShare(submission.contest)
        if (!isFrozen) {
            verify(frozenSubmissionRepository).save(any<FrozenSubmission>())
            verify(businessEventPublisher).publish(FrozenSubmissionEvent.Updated(submission.id))
        } else {
            verify(frozenSubmissionRepository, never()).save(any<FrozenSubmission>())
            verify(businessEventPublisher, never()).publish(any<FrozenSubmissionEvent.Updated>())
        }
        val execution = argumentCaptor<Execution>()
        verify(executionRepository).save(execution.capture())
        val output = execution.firstValue.output!!
        assertEquals(command.outputId, output.id)
        assertEquals("output-${command.outputId}.zip", output.filename)
        assertEquals("application/zip", output.contentType)
        assertEquals(Attachment.Context.EXECUTION_OUTPUT, output.context)
    }

    @ParameterizedTest
    @CsvSource(
        "ENABLED, ACCEPTED, false",
        "ENABLED, WRONG_ANSWER, false",
        "RECOMMEND_AC_WA, ACCEPTED, true",
        "RECOMMEND_AC_WA, WRONG_ANSWER, true",
        "RECOMMEND_AC_WA, TIME_LIMIT_EXCEEDED, false",
        "RECOMMEND_AC_WA, COMPILATION_ERROR, false",
        "RECOMMEND_ALL, ACCEPTED, true",
        "RECOMMEND_ALL, RUNTIME_ERROR, true",
    )
    fun `applies the answer or keeps it as a recommendation according to the autojudge mode`(
        mode: Contest.AutoJudgeMode,
        answer: Submission.Answer,
        isRecommendation: Boolean,
    ) {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(autoJudgeMode = mode))
        val problem = MockEntityFactory.problem(contest = contest)
        val submission =
            MockEntityFactory.submission(status = Submission.Status.JUDGING, answer = null, problem = problem)
        whenever(submissionRepository.findById(command.submissionId)).thenReturn(submission)

        service.execute(command.copy(answer = answer))

        if (isRecommendation) {
            assertEquals(Submission.Status.JUDGING, submission.status)
            assertNull(submission.answer)
            assertEquals(answer, submission.recommendedAnswer)
        } else {
            assertEquals(Submission.Status.JUDGED, submission.status)
            assertEquals(answer, submission.answer)
            assertNull(submission.recommendedAnswer)
        }
        verify(submissionRepository).save(submission)
        verify(executionRepository).save(any())
        verify(businessEventPublisher).publish(SubmissionEvent.Updated(submission.id))
        val frozen = argumentCaptor<FrozenSubmission>()
        verify(frozenSubmissionRepository).save(frozen.capture())
        assertEquals(submission.status, frozen.firstValue.status)
        assertEquals(submission.recommendedAnswer, frozen.firstValue.recommendedAnswer)
    }

    @Test
    fun `rejects missing or already judged submission`() {
        whenever(submissionRepository.findById(command.submissionId)).thenReturn(null)
        assertThrows(NotFoundException::class.java) {
            service.execute(command)
        }

        val judged = MockEntityFactory.submission(status = Submission.Status.JUDGED)
        whenever(submissionRepository.findById(command.submissionId)).thenReturn(judged)
        assertThrows(ForbiddenException::class.java) {
            service.execute(command)
        }
        verify(submissionRepository, never()).save(any())
    }
}

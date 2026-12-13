package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.UpdateSubmissionAnswerUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.IdGenerator
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class UpdateSubmissionAnswerServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val executionRepository = mock<ExecutionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val service =
        UpdateSubmissionAnswerService(
            contestRepository,
            submissionRepository,
            executionRepository,
            frozenSubmissionRepository,
            memberRepository,
            businessEventPublisher,
            dateTimeUtil = TestDateTimeUtil.system(),
        )

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `updates answer for authorized judge`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest(frozenAt = if (isFrozen) OffsetDateTime.now() else null)
        val problem = MockEntityFactory.problem(contest = contest)
        val submission = MockEntityFactory.submission(problem = problem)
        submission.recommendedAnswer = Submission.Answer.ACCEPTED
        val judge = MockEntityFactory.member(contest = contest, type = Member.Type.JUDGE)
        TestAuthentication.setMember(judge)
        whenever(submissionRepository.findByIdAndContestId(submission.id, contest.id)).thenReturn(submission)
        whenever(memberRepository.findByIdAndContestIdOrRoot(judge.id, contest.id)).thenReturn(judge)

        val response =
            service.execute(
                UpdateSubmissionAnswerUseCase.Command(contest.id, submission.id, 1L, Submission.Answer.ACCEPTED),
            )

        assertEquals(Submission.Status.JUDGED, submission.status)
        assertEquals(Submission.Answer.ACCEPTED, response.answer)
        assertNull(submission.recommendedAnswer)
        assertNull(response.recommendedAnswer)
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
    }

    @Test
    fun `throws NotFoundException when submission does not exist`() {
        val contest = MockEntityFactory.contest()
        val judge = MockEntityFactory.member(contest = contest, type = Member.Type.JUDGE)
        TestAuthentication.setMember(judge)
        whenever(submissionRepository.findByIdAndContestId(any(), any())).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(
                UpdateSubmissionAnswerUseCase.Command(
                    contest.id,
                    IdGenerator.getUUID(),
                    1L,
                    Submission.Answer.ACCEPTED,
                ),
            )
        }
        verify(submissionRepository, never()).save(any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `throws NotFoundException when member does not exist`() {
        val contest = MockEntityFactory.contest()
        val submission = MockEntityFactory.submission(problem = MockEntityFactory.problem(contest = contest))
        val judge = MockEntityFactory.member(contest = contest, type = Member.Type.JUDGE)
        TestAuthentication.setMember(judge)
        whenever(submissionRepository.findByIdAndContestId(submission.id, contest.id)).thenReturn(submission)
        whenever(memberRepository.findByIdAndContestIdOrRoot(judge.id, contest.id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(
                UpdateSubmissionAnswerUseCase.Command(
                    contest.id,
                    submission.id,
                    1L,
                    Submission.Answer.ACCEPTED,
                ),
            )
        }
        verify(submissionRepository, never()).save(any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `throws ForbiddenException when member is not a judge`() {
        val contest = MockEntityFactory.contest()
        val submission =
            MockEntityFactory.submission(
                member = MockEntityFactory.member(contest = contest),
                problem = MockEntityFactory.problem(contest = contest),
                status = Submission.Status.FAILED,
            )
        val contestant = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)
        TestAuthentication.setMember(contestant)
        whenever(submissionRepository.findByIdAndContestId(submission.id, contest.id)).thenReturn(submission)
        whenever(memberRepository.findByIdAndContestIdOrRoot(contestant.id, contest.id)).thenReturn(contestant)

        assertThrows(ForbiddenException::class.java) {
            service.execute(
                UpdateSubmissionAnswerUseCase.Command(
                    contest.id,
                    submission.id,
                    1L,
                    Submission.Answer.ACCEPTED,
                ),
            )
        }
        verify(submissionRepository, never()).save(any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `throws ForbiddenException when member does not belong to contest`() {
        val contest = MockEntityFactory.contest()
        val submission =
            MockEntityFactory.submission(
                member = MockEntityFactory.member(contest = contest),
                problem = MockEntityFactory.problem(contest = contest),
                status = Submission.Status.FAILED,
            )
        val judge = MockEntityFactory.member(type = Member.Type.JUDGE, contest = MockEntityFactory.contest())
        TestAuthentication.setMember(judge)
        whenever(submissionRepository.findByIdAndContestId(submission.id, contest.id)).thenReturn(submission)
        whenever(memberRepository.findByIdAndContestIdOrRoot(judge.id, contest.id)).thenReturn(judge)

        assertThrows(ForbiddenException::class.java) {
            service.execute(
                UpdateSubmissionAnswerUseCase.Command(
                    contest.id,
                    submission.id,
                    1L,
                    Submission.Answer.ACCEPTED,
                ),
            )
        }
        verify(submissionRepository, never()).save(any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `throws ForbiddenException when member is not a root, judge or admin`() {
        val contest = MockEntityFactory.contest()
        val submission =
            MockEntityFactory.submission(
                member = MockEntityFactory.member(contest = contest),
                problem = MockEntityFactory.problem(contest = contest),
                status = Submission.Status.FAILED,
            )
        val staff = MockEntityFactory.member(contest = contest, type = Member.Type.STAFF)
        TestAuthentication.setMember(staff)
        whenever(submissionRepository.findByIdAndContestId(submission.id, contest.id)).thenReturn(submission)
        whenever(memberRepository.findByIdAndContestIdOrRoot(staff.id, contest.id)).thenReturn(staff)

        assertThrows(ForbiddenException::class.java) {
            service.execute(
                UpdateSubmissionAnswerUseCase.Command(
                    contest.id,
                    submission.id,
                    1L,
                    Submission.Answer.ACCEPTED,
                ),
            )
        }
        verify(submissionRepository, never()).save(any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `rejects a change made from an outdated version`() {
        val contest = MockEntityFactory.contest()
        val problem = MockEntityFactory.problem(contest = contest)
        val submission = MockEntityFactory.submission(problem = problem)
        val judge = MockEntityFactory.member(contest = contest, type = Member.Type.JUDGE)
        TestAuthentication.setMember(judge)
        whenever(submissionRepository.findByIdAndContestId(submission.id, contest.id)).thenReturn(submission)
        whenever(memberRepository.findByIdAndContestIdOrRoot(judge.id, contest.id)).thenReturn(judge)

        // Made from an outdated copy, so it would overwrite the verdict another judge set since
        assertThrows<ConflictException> {
            service.execute(
                UpdateSubmissionAnswerUseCase.Command(contest.id, submission.id, 99L, Submission.Answer.ACCEPTED),
            )
        }
        verify(submissionRepository, never()).save(any())
    }
}

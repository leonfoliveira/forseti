package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime
import java.util.UUID

class ResubmitSubmissionsServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val executionRepository = mock<ExecutionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val service =
        ResubmitSubmissionsService(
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
    fun `resets the filtered submissions and publishes the events`(isFrozen: Boolean) {
        val contest = MockEntityFactory.contest(frozenAt = if (isFrozen) OffsetDateTime.now() else null)
        val member = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val otherProblem = MockEntityFactory.problem(contest = contest)
        val first = MockEntityFactory.submission(member = member, problem = problem, status = Submission.Status.FAILED)
        val sameCell = MockEntityFactory.submission(member = member, problem = problem, status = Submission.Status.FAILED)
        val otherCell =
            MockEntityFactory.submission(member = member, problem = otherProblem, status = Submission.Status.FAILED)
        val submissions = listOf(first, sameCell, otherCell)
        first.recommendedAnswer = Submission.Answer.ACCEPTED
        val previousJudgingIds = submissions.map { it.judgingId }
        arrangeCaller(contest, Member.Type.ADMIN)
        whenever(
            submissionRepository.findAllByContestIdAndFilters(contest.id, member.id, null, Submission.Status.FAILED),
        ).thenReturn(submissions)
        whenever(executionRepository.findAllBySubmissionIdIn(submissions.map { it.id })).thenReturn(emptyList())

        val response =
            service.execute(
                ResubmitSubmissionsUseCase.Command(contest.id, memberId = member.id, status = Submission.Status.FAILED),
            )

        submissions.forEach {
            assertEquals(Submission.Status.JUDGING, it.status)
            assertNull(it.answer)
            assertNull(it.recommendedAnswer)
        }
        // New attempts, so the results of the previous ones are ignored
        submissions.zip(previousJudgingIds).forEach { (submission, previous) -> assertNotEquals(previous, submission.judgingId) }
        assertEquals(submissions.map { it.id }, response.map { it.id })
        assertTrue(response.all { it.status == Submission.Status.JUDGING })
        verify(submissionRepository).saveAll(submissions)
        verify(businessEventPublisher).publish(SubmissionEvent.BulkResubmitted(contest.id, submissions.map { it.id }))
        verify(contestRepository).lockForShare(contest)
        if (!isFrozen) {
            val frozen = argumentCaptor<List<FrozenSubmission>>()
            verify(frozenSubmissionRepository).saveAll(frozen.capture())
            assertEquals(submissions.map { it.id }, frozen.firstValue.map { it.id })
            verify(businessEventPublisher).publish(FrozenSubmissionEvent.Updated(first.id))
            verify(businessEventPublisher).publish(FrozenSubmissionEvent.Updated(otherCell.id))
            verify(businessEventPublisher, never()).publish(FrozenSubmissionEvent.Updated(sameCell.id))
        } else {
            verify(frozenSubmissionRepository, never()).saveAll(any())
            verify(businessEventPublisher, never()).publish(any<FrozenSubmissionEvent.Updated>())
        }
    }

    @Test
    fun `allows root to resubmit every submission`() {
        val contest = MockEntityFactory.contest()
        val submission =
            MockEntityFactory.submission(
                member = MockEntityFactory.member(contest = contest),
                problem = MockEntityFactory.problem(contest = contest),
            )
        val root = MockEntityFactory.member(type = Member.Type.ROOT)
        TestAuthentication.setMember(root)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(root.id, contest.id)).thenReturn(root)
        whenever(submissionRepository.findAllByContestIdAndFilters(contest.id, null, null, null))
            .thenReturn(listOf(submission))

        val response = service.execute(ResubmitSubmissionsUseCase.Command(contest.id))

        assertEquals(listOf(submission.id), response.map { it.id })
        verify(businessEventPublisher).publish(SubmissionEvent.BulkResubmitted(contest.id, listOf(submission.id)))
    }

    @Test
    fun `returns an empty list and publishes nothing when no submission matches`() {
        val contest = MockEntityFactory.contest()
        arrangeCaller(contest, Member.Type.ADMIN)
        val problemId = UUID.randomUUID()
        whenever(submissionRepository.findAllByContestIdAndFilters(contest.id, null, problemId, null))
            .thenReturn(emptyList())

        val response = service.execute(ResubmitSubmissionsUseCase.Command(contest.id, problemId = problemId))

        assertTrue(response.isEmpty())
        verify(submissionRepository, never()).saveAll(any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `throws ForbiddenException when auto-judge is disabled`() {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(autoJudgeMode = Contest.AutoJudgeMode.DISABLED))
        arrangeCaller(contest, Member.Type.ADMIN)

        assertThrows(ForbiddenException::class.java) {
            service.execute(ResubmitSubmissionsUseCase.Command(contest.id))
        }
        verify(submissionRepository, never()).findAllByContestIdAndFilters(any(), any(), any(), any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @ParameterizedTest
    @EnumSource(value = Member.Type::class, names = ["JUDGE", "STAFF", "CONTESTANT", "UNOFFICIAL_CONTESTANT"])
    fun `throws ForbiddenException when member is not a root or an admin`(type: Member.Type) {
        val contest = MockEntityFactory.contest()
        arrangeCaller(contest, type)

        assertThrows(ForbiddenException::class.java) {
            service.execute(ResubmitSubmissionsUseCase.Command(contest.id))
        }
        verify(submissionRepository, never()).saveAll(any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `throws ForbiddenException when member does not belong to contest`() {
        val contest = MockEntityFactory.contest()
        val admin = MockEntityFactory.member(contest = MockEntityFactory.contest(), type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)

        assertThrows(ForbiddenException::class.java) {
            service.execute(ResubmitSubmissionsUseCase.Command(contest.id))
        }
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `throws NotFoundException when contest does not exist`() {
        val contest = MockEntityFactory.contest()
        TestAuthentication.setMember(MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN))
        whenever(contestRepository.findById(contest.id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(ResubmitSubmissionsUseCase.Command(contest.id))
        }
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `throws NotFoundException when member does not exist`() {
        val contest = MockEntityFactory.contest()
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(ResubmitSubmissionsUseCase.Command(contest.id))
        }
        verify(businessEventPublisher, never()).publish(any())
    }

    private fun arrangeCaller(
        contest: Contest,
        type: Member.Type,
    ): Member {
        val member = MockEntityFactory.member(contest = contest, type = type)
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        return member
    }
}

package com.forsetijudge.core.application.listener.balloon

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.Balloon
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.BalloonEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class BalloonSubmissionUpdatedEventListenerTest {
    private val submissionRepository = mock<SubmissionRepository>()
    private val balloonRepository = mock<BalloonRepository>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val listener = BalloonSubmissionUpdatedEventListener(submissionRepository, balloonRepository, businessEventPublisher)

    private val contest = MockEntityFactory.contest()
    private val contestant = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)
    private val problem = MockEntityFactory.problem(contest = contest)

    private fun submission(
        member: Member = contestant,
        status: Submission.Status = Submission.Status.JUDGED,
        answer: Submission.Answer? = Submission.Answer.ACCEPTED,
        createdAt: OffsetDateTime = OffsetDateTime.now(),
    ) = MockEntityFactory.submission(member = member, problem = problem, status = status, answer = answer, createdAt = createdAt)

    private fun givenSubmission(submission: Submission) {
        whenever(submissionRepository.findById(submission.id)).thenReturn(submission)
        whenever(submissionRepository.findAllByMemberIdAndProblemId(submission.member.id, problem.id)).thenReturn(listOf(submission))
        whenever(balloonRepository.save(any())).thenAnswer { it.arguments[0] }
    }

    @Test
    fun `throws when the submission does not exist`() {
        val event = SubmissionEvent.Updated(IdGenerator.getUUID())

        assertThrows<NotFoundException> { listener.handle(event) }
    }

    @Test
    fun `adds a balloon for the first accepted submission of a contestant on a problem`() {
        val submission = submission()
        givenSubmission(submission)

        listener.handle(SubmissionEvent.Updated(submission.id))

        val captor = argumentCaptor<Balloon>()
        verify(balloonRepository).save(captor.capture())
        val balloon = captor.firstValue
        assertEquals(contestant, balloon.member)
        assertEquals(problem, balloon.problem)
        assertEquals(submission, balloon.submission)
        assertEquals(null, balloon.deliveredAt)
        verify(businessEventPublisher).publish(BalloonEvent.Created(balloon.id))
    }

    @Test
    fun `adds a balloon for an unofficial contestant`() {
        val submission = submission(member = MockEntityFactory.member(contest = contest, type = Member.Type.UNOFFICIAL_CONTESTANT))
        givenSubmission(submission)

        listener.handle(SubmissionEvent.Updated(submission.id))

        verify(balloonRepository).save(any())
    }

    @Test
    fun `points the balloon to the earliest accepted submission when verdicts arrive out of order`() {
        val earlier = submission(createdAt = OffsetDateTime.now().minusMinutes(10))
        val wrong = submission(answer = Submission.Answer.WRONG_ANSWER, createdAt = OffsetDateTime.now().minusMinutes(20))
        val later = submission()
        givenSubmission(later)
        whenever(submissionRepository.findAllByMemberIdAndProblemId(contestant.id, problem.id)).thenReturn(listOf(later, wrong, earlier))

        listener.handle(SubmissionEvent.Updated(later.id))

        val captor = argumentCaptor<Balloon>()
        verify(balloonRepository).save(captor.capture())
        assertEquals(earlier, captor.firstValue.submission)
    }

    @Test
    fun `does not add a second balloon for the same contestant and problem`() {
        val submission = submission()
        givenSubmission(submission)
        whenever(balloonRepository.existsByMemberIdAndProblemId(contestant.id, problem.id)).thenReturn(true)

        listener.handle(SubmissionEvent.Updated(submission.id))

        verify(balloonRepository, never()).save(any())
        verify(businessEventPublisher, never()).publish(any())
    }

    @Test
    fun `does not add a balloon when the balloon queue is disabled`() {
        contest.settings = Contest.Settings(isBalloonEnabled = false)
        val submission = submission()
        givenSubmission(submission)

        listener.handle(SubmissionEvent.Updated(submission.id))

        verify(balloonRepository, never()).save(any())
    }

    @Test
    fun `does not add a balloon for a submission that is not accepted`() {
        val submission = submission(answer = Submission.Answer.WRONG_ANSWER)
        givenSubmission(submission)

        listener.handle(SubmissionEvent.Updated(submission.id))

        verify(balloonRepository, never()).save(any())
    }

    @Test
    fun `does not add a balloon for an accepted answer that is not final yet`() {
        val submission = submission(status = Submission.Status.JUDGING)
        givenSubmission(submission)

        listener.handle(SubmissionEvent.Updated(submission.id))

        verify(balloonRepository, never()).save(any())
    }

    @ParameterizedTest
    @EnumSource(value = Member.Type::class, names = ["ROOT", "ADMIN", "JUDGE", "STAFF", "AUDITOR"])
    fun `does not add a balloon for members that are not contestants`(type: Member.Type) {
        val submission = submission(member = MockEntityFactory.member(contest = contest, type = type))
        givenSubmission(submission)

        listener.handle(SubmissionEvent.Updated(submission.id))

        verify(balloonRepository, never()).save(any())
    }
}

package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.contest.ResumeContestUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.IdGenerator
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class ResumeContestServiceTest {
    private val contests = mock<ContestRepository>()
    private val members = mock<MemberRepository>()
    private val problems = mock<ProblemRepository>()
    private val events = mock<BusinessEventPublisher>()
    private val now = OffsetDateTime.now()
    private val service = ResumeContestService(contests, members, problems, events, dateTimeUtil = TestDateTimeUtil.fixed(now))

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    private fun setUp(
        contest: Contest,
        type: Member.Type = Member.Type.ADMIN,
    ): Member {
        val member = MockEntityFactory.member(contest = contest, type = type)
        TestAuthentication.setMember(member)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        return member
    }

    @Test
    fun `resumes paused contest keeping a future endAt`() {
        val endAt = now.plusHours(1)
        val contest = MockEntityFactory.contest(startAt = now.minusHours(1), endAt = endAt, pausedAt = now.minusMinutes(5))
        setUp(contest)
        val contestant = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(contestant))
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(problem))

        val response = service.execute(ResumeContestUseCase.Command(contest.id, 1L))

        assertNull(contest.pausedAt)
        assertNull(response.pausedAt)
        assertEquals(endAt, contest.endAt)
        assertEquals(listOf(contestant.id), response.members.map { it.id })
        assertEquals(listOf(problem.id), response.problems.map { it.id })
        verify(contests).save(contest)
        verify(events).publish(ContestEvent.Resumed(contest.id))
    }

    @Test
    fun `ends the contest now when endAt passed while paused`() {
        val contest =
            MockEntityFactory.contest(
                startAt = now.minusHours(2),
                endAt = now.minusMinutes(10),
                pausedAt = now.minusMinutes(30),
            )
        setUp(contest)

        val response = service.execute(ResumeContestUseCase.Command(contest.id, 1L))

        assertNull(contest.pausedAt)
        assertEquals(now, contest.endAt)
        assertEquals(now, response.endAt)
        verify(contests).save(contest)
        verify(events).publish(ContestEvent.Resumed(contest.id))
    }

    @Test
    fun `ends the contest now when endAt is exactly now`() {
        val contest = MockEntityFactory.contest(startAt = now.minusHours(2), endAt = now, pausedAt = now.minusMinutes(30))
        setUp(contest)

        service.execute(ResumeContestUseCase.Command(contest.id, 1L))

        assertEquals(now, contest.endAt)
    }

    @Test
    fun `throws NotFoundException when contest does not exist`() {
        val contestId = IdGenerator.getUUID()
        TestAuthentication.setMember(MockEntityFactory.member(type = Member.Type.ADMIN))
        whenever(contests.findById(contestId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(ResumeContestUseCase.Command(contestId, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws NotFoundException when member does not exist`() {
        val contest = MockEntityFactory.contest(pausedAt = now)
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(ResumeContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when member is not admin or root`() {
        val contest = MockEntityFactory.contest(pausedAt = now)
        setUp(contest, Member.Type.JUDGE)

        assertThrows(ForbiddenException::class.java) {
            service.execute(ResumeContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when contest is not paused`() {
        val contest = MockEntityFactory.contest()
        setUp(contest)

        assertThrows(ForbiddenException::class.java) {
            service.execute(ResumeContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `rejects a change made from an outdated version`() {
        val endAt = now.plusHours(1)
        val contest = MockEntityFactory.contest(startAt = now.minusHours(1), endAt = endAt, pausedAt = now.minusMinutes(5))
        setUp(contest)
        val contestant = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(contestant))
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(problem))

        // Made from an outdated copy, so it would overwrite the changes made since
        assertThrows<ConflictException> {
            service.execute(ResumeContestUseCase.Command(contest.id, 99L))
        }
    }
}

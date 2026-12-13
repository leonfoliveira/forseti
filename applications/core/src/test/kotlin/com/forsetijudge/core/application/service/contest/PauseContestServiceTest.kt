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
import com.forsetijudge.core.port.input.usecase.contest.PauseContestUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.IdGenerator
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class PauseContestServiceTest {
    private val contests = mock<ContestRepository>()
    private val members = mock<MemberRepository>()
    private val problems = mock<ProblemRepository>()
    private val events = mock<BusinessEventPublisher>()
    private val now = OffsetDateTime.now()
    private val service = PauseContestService(contests, members, problems, events, dateTimeUtil = TestDateTimeUtil.fixed(now))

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
    fun `pauses active contest and publishes event`() {
        val contest = MockEntityFactory.contest(startAt = now.minusHours(1), endAt = now.plusHours(1))
        setUp(contest)
        val contestant = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(contestant))
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(problem))

        val response = service.execute(PauseContestUseCase.Command(contest.id, 1L))

        assertEquals(now, contest.pausedAt)
        assertEquals(now, response.pausedAt)
        assertEquals(listOf(contestant.id), response.members.map { it.id })
        assertEquals(listOf(problem.id), response.problems.map { it.id })
        verify(contests).save(contest)
        verify(events).publish(ContestEvent.Paused(contest.id))
    }

    @Test
    fun `pauses active contest as root`() {
        val contest = MockEntityFactory.contest(startAt = now.minusHours(1), endAt = now.plusHours(1))
        val root = MockEntityFactory.member(type = Member.Type.ROOT)
        TestAuthentication.setMember(root)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(root.id, contest.id)).thenReturn(root)

        service.execute(PauseContestUseCase.Command(contest.id, 1L))

        assertEquals(now, contest.pausedAt)
        verify(events).publish(ContestEvent.Paused(contest.id))
    }

    @Test
    fun `throws NotFoundException when contest does not exist`() {
        val contestId = IdGenerator.getUUID()
        TestAuthentication.setMember(MockEntityFactory.member(type = Member.Type.ADMIN))
        whenever(contests.findById(contestId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(PauseContestUseCase.Command(contestId, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws NotFoundException when member does not exist`() {
        val contest = MockEntityFactory.contest()
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(PauseContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when member is not admin or root`() {
        val contest = MockEntityFactory.contest(startAt = now.minusHours(1), endAt = now.plusHours(1))
        setUp(contest, Member.Type.JUDGE)

        assertThrows(ForbiddenException::class.java) {
            service.execute(PauseContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when contest has not started`() {
        val contest = MockEntityFactory.contest(startAt = now.plusHours(1), endAt = now.plusHours(2))
        setUp(contest)

        assertThrows(ForbiddenException::class.java) {
            service.execute(PauseContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when contest has ended`() {
        val contest = MockEntityFactory.contest(startAt = now.minusHours(2), endAt = now.minusHours(1))
        setUp(contest)

        assertThrows(ForbiddenException::class.java) {
            service.execute(PauseContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when contest is already paused`() {
        val pausedAt = now.minusMinutes(5)
        val contest = MockEntityFactory.contest(startAt = now.minusHours(1), endAt = now.plusHours(1), pausedAt = pausedAt)
        setUp(contest)

        assertThrows(ForbiddenException::class.java) {
            service.execute(PauseContestUseCase.Command(contest.id, 1L))
        }
        assertEquals(pausedAt, contest.pausedAt)
        verify(contests, never()).save(any())
    }

    @Test
    fun `rejects a change made from an outdated version`() {
        val contest = MockEntityFactory.contest(startAt = now.minusHours(1), endAt = now.plusHours(1))
        setUp(contest)
        val contestant = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(contestant))
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(problem))

        // Made from an outdated copy, so it would overwrite the changes made since
        assertThrows<ConflictException> {
            service.execute(PauseContestUseCase.Command(contest.id, 99L))
        }
    }
}

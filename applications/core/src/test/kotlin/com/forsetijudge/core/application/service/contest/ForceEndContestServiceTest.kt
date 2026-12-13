package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.contest.ForceEndContestUseCase
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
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

class ForceEndContestServiceTest {
    private val contests = mock<ContestRepository>()
    private val members = mock<MemberRepository>()
    private val problems = mock<ProblemRepository>()
    private val autoFreezeQueueProducer = mock<AutoFreezeQueueProducer>()
    private val events = mock<BusinessEventPublisher>()
    private val now = OffsetDateTime.now()
    private val service =
        ForceEndContestService(contests, members, problems, autoFreezeQueueProducer, events, dateTimeUtil = TestDateTimeUtil.fixed(now))

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    @Test
    fun `ends active contest and publishes update`() {
        val contest = MockEntityFactory.contest()
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        val contestant = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(contestant))
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(problem))

        val response = service.execute(ForceEndContestUseCase.Command(contest.id, 1L))

        assertEquals(contest.id, response.id)
        assertEquals(listOf(contestant.id), response.members.map { it.id })
        assertEquals(listOf(problem.id), response.problems.map { it.id })
        assertEquals(now, contest.endAt)
        verify(contests).save(contest)
        // An ended contest must not be frozen later by its schedule
        verify(autoFreezeQueueProducer).cancel(contest.id)
        verify(events).publish(ContestEvent.Updated(contest.id, admin.id))
    }

    @Test
    fun `ends paused contest and clears the pause`() {
        val contest = MockEntityFactory.contest(endAt = now.minusMinutes(1), pausedAt = now.minusMinutes(10))
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)

        val response = service.execute(ForceEndContestUseCase.Command(contest.id, 1L))

        assertEquals(now, response.endAt)
        assertEquals(null, response.pausedAt)
        verify(contests).save(contest)
    }

    @Test
    fun `throws NotFoundException when contest does not exist`() {
        val contestId = IdGenerator.getUUID()
        val admin = MockEntityFactory.member(type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contestId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(ForceEndContestUseCase.Command(contestId, 1L))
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
            service.execute(ForceEndContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when member does not belongs to contest`() {
        val contest = MockEntityFactory.contest()
        val admin = MockEntityFactory.member(type = Member.Type.ADMIN, contest = MockEntityFactory.contest())
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)

        assertThrows(ForbiddenException::class.java) {
            service.execute(ForceEndContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when member is not admin or root`() {
        val contest = MockEntityFactory.contest()
        val contestant = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)
        TestAuthentication.setMember(contestant)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(contestant.id, contest.id)).thenReturn(contestant)

        assertThrows(ForbiddenException::class.java) {
            service.execute(ForceEndContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `throws ForbiddenException when contest is not active`() {
        val contest =
            MockEntityFactory.contest(
                startAt = OffsetDateTime.now().plusDays(1),
                endAt = OffsetDateTime.now().plusDays(2),
            )
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)

        assertThrows(ForbiddenException::class.java) {
            service.execute(ForceEndContestUseCase.Command(contest.id, 1L))
        }
        verify(contests, never()).save(any())
    }

    @Test
    fun `rejects a change made from an outdated version`() {
        val contest = MockEntityFactory.contest()
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        val contestant = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(contestant))
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(problem))

        // Made from an outdated copy, so it would overwrite the changes made since
        assertThrows<ConflictException> {
            service.execute(ForceEndContestUseCase.Command(contest.id, 99L))
        }
    }
}

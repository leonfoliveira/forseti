package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.contest.FreezeContestUseCase
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class FreezeContestServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val problemRepository = mock<ProblemRepository>()
    private val autoFreezeQueueProducer = mock<AutoFreezeQueueProducer>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val now = OffsetDateTime.now()
    private val service =
        FreezeContestService(
            contestRepository,
            memberRepository,
            problemRepository,
            autoFreezeQueueProducer,
            businessEventPublisher,
            dateTimeUtil = TestDateTimeUtil.fixed(now),
        )

    val contest =
        MockEntityFactory.contest(startAt = OffsetDateTime.now().minusDays(1), endAt = OffsetDateTime.now().plusDays(1))
    val member = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
    val submission = MockEntityFactory.submission()

    @Test
    fun `should throw NotFoundException when contest does not exist`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(null)

        assertThrows<NotFoundException> {
            service.execute(FreezeContestUseCase.Command(contestId = contest.id, version = 1L))
        }
    }

    @Test
    fun `should throw NotFoundException when member does not exist`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> {
            service.execute(FreezeContestUseCase.Command(contestId = contest.id, version = 1L))
        }
    }

    @Test
    fun `should throw ForbiddenException when member does not belongs to contest`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(
            MockEntityFactory.member(type = Member.Type.ADMIN, contest = MockEntityFactory.contest()),
        )

        assertThrows<ForbiddenException> {
            service.execute(FreezeContestUseCase.Command(contestId = contest.id, version = 1L))
        }
    }

    @Test
    fun `should throw ForbiddenException when member is not admin or root`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(
            MockEntityFactory.member(type = Member.Type.CONTESTANT, contest = contest),
        )

        assertThrows<ForbiddenException> {
            service.execute(FreezeContestUseCase.Command(contestId = contest.id, version = 1L))
        }
    }

    @Test
    fun `should throw ForbiddenException when contest has ended`() {
        TestAuthentication.setMember(member)
        val endedContest = MockEntityFactory.contest(endAt = OffsetDateTime.now().minusDays(1))
        whenever(contestRepository.findByIdForUpdate(endedContest.id)).thenReturn(endedContest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, endedContest.id)).thenReturn(
            MockEntityFactory.member(type = Member.Type.ADMIN, contest = endedContest),
        )

        assertThrows<ForbiddenException> {
            service.execute(FreezeContestUseCase.Command(contestId = endedContest.id, version = 1L))
        }
    }

    @Test
    fun `should throw ForbiddenException when contest is already frozen`() {
        TestAuthentication.setMember(member)
        val frozenContest = MockEntityFactory.contest(frozenAt = OffsetDateTime.now().minusDays(1))
        whenever(contestRepository.findByIdForUpdate(frozenContest.id)).thenReturn(frozenContest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, frozenContest.id)).thenReturn(
            MockEntityFactory.member(type = Member.Type.ADMIN, contest = frozenContest),
        )

        assertThrows<ForbiddenException> {
            service.execute(FreezeContestUseCase.Command(contestId = frozenContest.id, version = 1L))
        }
    }

    @Test
    fun `should freeze contest successfully`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(
            MockEntityFactory.member(type = Member.Type.ADMIN, contest = contest),
        )

        val result = service.execute(FreezeContestUseCase.Command(contestId = contest.id, version = 1L))

        assertEquals(contest.id, result.id)
        assertEquals(now, result.frozenAt)
        verify(contestRepository).save(contest)
        verify(autoFreezeQueueProducer).cancel(contestId = contest.id)
        verify(businessEventPublisher).publish(ContestEvent.Frozen(contestId = contest.id))
    }

    @Test
    fun `rejects a change made from an outdated version`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(
            MockEntityFactory.member(type = Member.Type.ADMIN, contest = contest),
        )

        // Made from an outdated copy, so it would overwrite the changes made since
        assertThrows<ConflictException> {
            service.execute(FreezeContestUseCase.Command(contestId = contest.id, version = 99L))
        }
    }
}

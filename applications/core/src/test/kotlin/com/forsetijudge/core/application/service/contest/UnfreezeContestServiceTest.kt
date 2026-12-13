package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.contest.UnfreezeContestUseCase
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.argThat
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class UnfreezeContestServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val problemRepository = mock<ProblemRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val leaderboardCellCacheStore = mock<LeaderboardCellCacheStore>()
    private val autoFreezeQueueProducer = mock<AutoFreezeQueueProducer>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    val service =
        UnfreezeContestService(
            contestRepository,
            memberRepository,
            problemRepository,
            submissionRepository,
            frozenSubmissionRepository,
            leaderboardCellCacheStore,
            autoFreezeQueueProducer,
            businessEventPublisher,
            dateTimeUtil = TestDateTimeUtil.system(),
        )

    val contest =
        MockEntityFactory.contest(frozenAt = OffsetDateTime.now().minusDays(1))
    val member = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)

    @Test
    fun `should throw NotFoundException when contest does not exist`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(null)

        assertThrows<NotFoundException> {
            service.execute(UnfreezeContestUseCase.Command(contestId = contest.id, version = 1L))
        }
    }

    @Test
    fun `should throw NotFoundException when member does not exist`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> {
            service.execute(UnfreezeContestUseCase.Command(contestId = contest.id, version = 1L))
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
            service.execute(UnfreezeContestUseCase.Command(contestId = contest.id, version = 1L))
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
            service.execute(UnfreezeContestUseCase.Command(contestId = contest.id, version = 1L))
        }
    }

    @Test
    fun `should throw ForbiddenException when contest is not frozen`() {
        TestAuthentication.setMember(member)
        val unfrozenContest = MockEntityFactory.contest(frozenAt = null)
        whenever(contestRepository.findByIdForUpdate(unfrozenContest.id)).thenReturn(unfrozenContest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, unfrozenContest.id)).thenReturn(
            MockEntityFactory.member(type = Member.Type.ADMIN, contest = unfrozenContest),
        )

        assertThrows<ForbiddenException> {
            service.execute(UnfreezeContestUseCase.Command(contestId = unfrozenContest.id, version = 1L))
        }
    }

    @Test
    fun `should unfreeze contest successfully`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        val updatedSubmissions = listOf(MockEntityFactory.submission())
        whenever(submissionRepository.findAllByContestAndUpdatedAtAfter(contest.id, contest.frozenAt!!)).thenReturn(
            updatedSubmissions,
        )

        val result = service.execute(UnfreezeContestUseCase.Command(contestId = contest.id, version = 1L))

        assertEquals(contest.id, result.id)
        assertFalse(contest.isFrozen(now = OffsetDateTime.now()))
        verify(contestRepository).save(contest)
        verify(frozenSubmissionRepository).saveAll(any<List<FrozenSubmission>>())
        verify(autoFreezeQueueProducer).cancel(contestId = contest.id)
        verify(leaderboardCellCacheStore).evictAll(contestId = contest.id, isFrozen = true)
        verify(businessEventPublisher).publish(
            argThat {
                this is ContestEvent.Unfrozen && this.contestId == contest.id
            },
        )
    }

    @Test
    fun `rejects a change made from an outdated version`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findByIdForUpdate(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        val updatedSubmissions = listOf(MockEntityFactory.submission())
        whenever(submissionRepository.findAllByContestAndUpdatedAtAfter(contest.id, contest.frozenAt!!)).thenReturn(
            updatedSubmissions,
        )

        // Made from an outdated copy, so it would overwrite the changes made since
        assertThrows<ConflictException> {
            service.execute(UnfreezeContestUseCase.Command(contestId = contest.id, version = 99L))
        }
    }
}

package com.forsetijudge.core.application.service.dashboard

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardBuilder
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.input.usecase.dashboard.BuildContestantDashboardUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class BuildContestantDashboardServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val problemRepository = mock<ProblemRepository>()
    private val announcementRepository = mock<AnnouncementRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val clarificationRepository = mock<ClarificationRepository>()
    private val printRequestRepository = mock<PrintRequestRepository>()
    private val leaderboardBuilder = mock<LeaderboardBuilder>()
    private val service =
        BuildContestantDashboardService(
            contestRepository,
            memberRepository,
            problemRepository,
            announcementRepository,
            submissionRepository,
            frozenSubmissionRepository,
            clarificationRepository,
            printRequestRepository,
            leaderboardBuilder,
            dateTimeUtil = TestDateTimeUtil.system(),
        )

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    @Test
    fun `builds the dashboard successfully`() {
        val contest = MockEntityFactory.contest()
        val contestant = MockEntityFactory.member(contest = contest)
        TestAuthentication.setMember(contestant)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(contestant.id, contest.id)).thenReturn(contestant)
        whenever(leaderboardBuilder.get(contest, contest.isFrozen(now = OffsetDateTime.now()))).thenReturn(
            MockModelFactory.leaderboard(
                contestId = contest.id,
            ),
        )
        whenever(submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(frozenSubmissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(
            submissionRepository.findPageByContestIdAndMemberId(contest.id, contestant.id, null, Params.PAGE_SIZE),
        ).thenReturn(emptyList())
        whenever(
            clarificationRepository.findPageByContestIdAndMemberIdOrIsPublic(contest.id, contestant.id, null, Params.PAGE_SIZE),
        ).thenReturn(
            emptyList(),
        )
        whenever(
            printRequestRepository.findPageByContestIdAndMemberId(
                contest.id,
                contestant.id,
                null,
                Params.PAGE_SIZE,
            ),
        ).thenReturn(emptyList())

        val result = service.execute(BuildContestantDashboardUseCase.Command(contest.id))

        assertEquals(contest.id, result.contest.id)
        assertEquals(emptyList<Any>(), result.memberSubmissions)
        verify(submissionRepository).findPageByContestIdAndMemberId(contest.id, contestant.id, null, Params.PAGE_SIZE)
    }

    @Test
    fun `builds the dashboard successfully when contest is frozen`() {
        val contest = MockEntityFactory.contest(frozenAt = OffsetDateTime.now().minusDays(1))
        val contestant = MockEntityFactory.member(contest = contest)
        TestAuthentication.setMember(contestant)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(contestant.id, contest.id)).thenReturn(contestant)
        whenever(leaderboardBuilder.get(contest, contest.isFrozen(now = OffsetDateTime.now()))).thenReturn(
            MockModelFactory.leaderboard(
                contestId = contest.id,
            ),
        )
        whenever(submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(frozenSubmissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(
            submissionRepository.findPageByContestIdAndMemberId(contest.id, contestant.id, null, Params.PAGE_SIZE),
        ).thenReturn(emptyList())
        whenever(
            clarificationRepository.findPageByContestIdAndMemberIdOrIsPublic(contest.id, contestant.id, null, Params.PAGE_SIZE),
        ).thenReturn(
            emptyList(),
        )
        whenever(
            printRequestRepository.findPageByContestIdAndMemberId(
                contest.id,
                contestant.id,
                null,
                Params.PAGE_SIZE,
            ),
        ).thenReturn(emptyList())

        val result = service.execute(BuildContestantDashboardUseCase.Command(contest.id))

        assertEquals(contest.id, result.contest.id)
        assertEquals(emptyList<Any>(), result.memberSubmissions)
        verify(frozenSubmissionRepository).findPageByContestId(contest.id, null, Params.PAGE_SIZE)
    }

    @Test
    fun `throws NotFoundException when contest does not exist`() {
        val contestant = MockEntityFactory.member()
        TestAuthentication.setMember(contestant)
        whenever(contestRepository.findById(any())).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(BuildContestantDashboardUseCase.Command(MockEntityFactory.contest().id))
        }
    }

    @Test
    fun `throws NotFoundException when member does not exist`() {
        val contest = MockEntityFactory.contest()
        TestAuthentication.setMember(MockEntityFactory.member())
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(any(), any())).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(BuildContestantDashboardUseCase.Command(contest.id))
        }
    }

    @Test
    fun `throws ForbiddenException when member does not belong to contest`() {
        val contest = MockEntityFactory.contest()
        val contestant = MockEntityFactory.member(type = Member.Type.CONTESTANT, contest = MockEntityFactory.contest())
        TestAuthentication.setMember(contestant)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(contestant.id, contest.id)).thenReturn(contestant)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildContestantDashboardUseCase.Command(contest.id))
        }
    }

    @Test
    fun `throws ForbiddenException when member is not a contestant`() {
        val contest = MockEntityFactory.contest()
        val judge = MockEntityFactory.member(contest = contest, type = Member.Type.JUDGE)
        TestAuthentication.setMember(judge)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(judge.id, contest.id)).thenReturn(judge)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildContestantDashboardUseCase.Command(contest.id))
        }
    }

    @Test
    fun `throws ForbiddenException when contest has not started`() {
        val contest = MockEntityFactory.contest(startAt = OffsetDateTime.now().plusDays(1))
        val contestant = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)
        TestAuthentication.setMember(contestant)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(contestant.id, contest.id)).thenReturn(contestant)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildContestantDashboardUseCase.Command(contest.id))
        }
    }
}

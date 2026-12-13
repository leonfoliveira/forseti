package com.forsetijudge.core.application.service.dashboard

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.leaderboard.LeaderboardBuilder
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.input.usecase.dashboard.BuildStaffDashboardUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever

class BuildStaffDashboardServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val problemRepository = mock<ProblemRepository>()
    private val announcementRepository = mock<AnnouncementRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val clarificationRepository = mock<ClarificationRepository>()
    private val printRequestRepository = mock<PrintRequestRepository>()
    private val balloonRepository = mock<BalloonRepository>()
    private val leaderboardBuilder = mock<LeaderboardBuilder>()
    private val service =
        BuildStaffDashboardService(
            contestRepository,
            memberRepository,
            problemRepository,
            announcementRepository,
            submissionRepository,
            clarificationRepository,
            printRequestRepository,
            balloonRepository,
            leaderboardBuilder,
        )

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    @Test
    fun `builds staff dashboard`() {
        val contest = MockEntityFactory.contest()
        val staff = MockEntityFactory.member(contest = contest, type = Member.Type.STAFF)
        TestAuthentication.setMember(staff)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(staff.id, contest.id)).thenReturn(staff)
        whenever(leaderboardBuilder.get(eq(contest), any())).thenReturn(
            MockModelFactory.leaderboard(
                contestId = contest.id,
            ),
        )
        whenever(submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(submissionRepository.findPageByContestIdAndMemberId(contest.id, staff.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(clarificationRepository.findPageByContestIdAndIsPublic(contest.id, null, Params.PAGE_SIZE)).thenReturn(
            emptyList(),
        )
        whenever(printRequestRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())

        val result = service.execute(BuildStaffDashboardUseCase.Command(contest.id))

        assertEquals(contest.id, result.contest.id)
    }

    @Test
    fun `throws NotFoundException when contest does not exist`() {
        val contest = MockEntityFactory.contest()
        val staff = MockEntityFactory.member(type = Member.Type.STAFF)
        TestAuthentication.setMember(staff)
        whenever(contestRepository.findById(contest.id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(BuildStaffDashboardUseCase.Command(contest.id))
        }
    }

    @Test
    fun `throws NotFoundException when member does not exist`() {
        val contest = MockEntityFactory.contest()
        val staff = MockEntityFactory.member(type = Member.Type.STAFF)
        TestAuthentication.setMember(staff)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(staff.id, contest.id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(BuildStaffDashboardUseCase.Command(contest.id))
        }
    }

    @Test
    fun `throws ForbiddenException when member does not belong to contest`() {
        val contest = MockEntityFactory.contest()
        val staff = MockEntityFactory.member(type = Member.Type.STAFF, contest = MockEntityFactory.contest())
        TestAuthentication.setMember(staff)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(staff.id, contest.id)).thenReturn(staff)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildStaffDashboardUseCase.Command(contest.id))
        }
    }

    @Test
    fun `throws ForbiddenException when member is not a staff`() {
        val contest = MockEntityFactory.contest()
        val contestant = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)
        TestAuthentication.setMember(contestant)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(contestant.id, contest.id)).thenReturn(contestant)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildStaffDashboardUseCase.Command(contest.id))
        }
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `includes the balloon queue only when it is enabled`(isBalloonEnabled: Boolean) {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(isBalloonEnabled = isBalloonEnabled))
        val member = MockEntityFactory.member(contest = contest, type = Member.Type.STAFF)
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        whenever(leaderboardBuilder.get(eq(contest), any())).thenReturn(MockModelFactory.leaderboard(contestId = contest.id))
        val balloon = MockEntityFactory.balloon(contest = contest)
        whenever(balloonRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(listOf(balloon))

        val result = service.execute(BuildStaffDashboardUseCase.Command(contest.id))

        assertEquals(if (isBalloonEnabled) listOf(balloon.id) else emptyList(), result.balloons.map { it.id })
    }
}

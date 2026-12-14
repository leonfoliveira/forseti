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
import com.forsetijudge.core.port.input.usecase.dashboard.BuildAdminDashboardUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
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
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class BuildAdminDashboardServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val problemRepository = mock<ProblemRepository>()
    private val announcementRepository = mock<AnnouncementRepository>()
    private val executionRepository = mock<ExecutionRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val clarificationRepository = mock<ClarificationRepository>()
    private val printRequestRepository = mock<PrintRequestRepository>()
    private val balloonRepository = mock<BalloonRepository>()
    private val leaderboardBuilder = mock<LeaderboardBuilder>()
    private val service =
        BuildAdminDashboardService(
            contestRepository,
            memberRepository,
            problemRepository,
            announcementRepository,
            executionRepository,
            submissionRepository,
            clarificationRepository,
            printRequestRepository,
            balloonRepository,
            leaderboardBuilder,
        )

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    @Test
    fun `builds dashboard for root`() {
        val contest = MockEntityFactory.contest()
        val root = MockEntityFactory.member(type = Member.Type.ROOT)
        TestAuthentication.setMember(root)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(root.id, contest.id)).thenReturn(root)
        whenever(
            leaderboardBuilder.get(
                eq(contest),
                any(),
            ),
        ).thenReturn(MockModelFactory.leaderboard(contestId = contest.id))
        val contestant = MockEntityFactory.member(contest = contest)
        val problem = MockEntityFactory.problem(contest = contest)
        val announcement = MockEntityFactory.announcement(contest = contest, member = root)
        val submission = MockEntityFactory.submission(member = contestant, problem = problem)
        val otherSubmission = MockEntityFactory.submission(member = contestant, problem = problem)
        val execution = MockEntityFactory.execution(submission = submission)
        whenever(
            submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE),
        ).thenReturn(listOf(submission, otherSubmission))
        whenever(executionRepository.findAllBySubmissionIdIn(listOf(submission.id, otherSubmission.id))).thenReturn(listOf(execution))
        whenever(problemRepository.findAllByContestId(contest.id)).thenReturn(listOf(problem))
        whenever(announcementRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(listOf(announcement))
        whenever(clarificationRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(printRequestRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(memberRepository.findAllByContestIdOrRoot(contest.id)).thenReturn(listOf(root, contestant))

        val result = service.execute(BuildAdminDashboardUseCase.Command(contest.id))

        assertEquals(contest.id, result.contest.id)
        assertEquals(listOf(root.id, contestant.id), result.members.map { it.id })
        assertEquals(listOf(problem.id), result.problems.map { it.id })
        assertEquals(listOf(announcement.id), result.announcements.map { it.id })
        assertEquals(listOf(listOf(execution.id.toString()), emptyList()), result.submissions.map { it.executions.map { e -> e.id } })
        verify(leaderboardBuilder).get(contest, false)
        verify(leaderboardBuilder).get(contest, true)
        verify(submissionRepository).findPageByContestId(contest.id, null, Params.PAGE_SIZE)
    }

    @Test
    fun `throws NotFoundException when contest does not exist`() {
        val root = MockEntityFactory.member(type = Member.Type.ROOT)
        TestAuthentication.setMember(root)
        whenever(contestRepository.findById(any())).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(BuildAdminDashboardUseCase.Command(MockEntityFactory.contest().id))
        }
        verify(leaderboardBuilder, never()).get(any(), any())
    }

    @Test
    fun `throws NotFoundException when member is not found`() {
        val contest = MockEntityFactory.contest()
        TestAuthentication.setMember(MockEntityFactory.member(type = Member.Type.ROOT))
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(any(), any())).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(BuildAdminDashboardUseCase.Command(contest.id))
        }
        verify(leaderboardBuilder, never()).get(any(), any())
    }

    @Test
    fun `throws ForbiddenException when member does not belongs to contest`() {
        val contest = MockEntityFactory.contest()
        val admin = MockEntityFactory.member(type = Member.Type.ADMIN, contest = MockEntityFactory.contest())
        TestAuthentication.setMember(admin)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildAdminDashboardUseCase.Command(contest.id))
        }
        verify(leaderboardBuilder, never()).get(any(), any())
    }

    @Test
    fun `throws ForbiddenException when member is not root or admin`() {
        val contest = MockEntityFactory.contest()
        val contestant = MockEntityFactory.member(type = Member.Type.CONTESTANT, contest = contest)
        TestAuthentication.setMember(contestant)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(contestant.id, contest.id)).thenReturn(contestant)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildAdminDashboardUseCase.Command(contest.id))
        }
        verify(leaderboardBuilder, never()).get(any(), any())
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `includes the balloon queue only when it is enabled`(isBalloonEnabled: Boolean) {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(isBalloonEnabled = isBalloonEnabled))
        val member = MockEntityFactory.member(type = Member.Type.ROOT)
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        whenever(leaderboardBuilder.get(eq(contest), any())).thenReturn(MockModelFactory.leaderboard(contestId = contest.id))
        val balloon = MockEntityFactory.balloon(contest = contest)
        whenever(balloonRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(listOf(balloon))

        val result = service.execute(BuildAdminDashboardUseCase.Command(contest.id))

        assertEquals(if (isBalloonEnabled) listOf(balloon.id) else emptyList(), result.balloons.map { it.id })
    }
}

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
import com.forsetijudge.core.port.input.usecase.dashboard.BuildSpectatorDashboardUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class BuildSpectatorDashboardServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val problemRepository = mock<ProblemRepository>()
    private val announcementRepository = mock<AnnouncementRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val clarificationRepository = mock<ClarificationRepository>()
    private val leaderboardBuilder = mock<LeaderboardBuilder>()
    private val service =
        BuildSpectatorDashboardService(
            contestRepository,
            memberRepository,
            problemRepository,
            announcementRepository,
            submissionRepository,
            frozenSubmissionRepository,
            clarificationRepository,
            leaderboardBuilder,
            dateTimeUtil = TestDateTimeUtil.system(),
        )

    @Test
    fun `builds public dashboard after contest starts`() {
        TestAuthentication.clear()
        val contest = MockEntityFactory.contest(startAt = OffsetDateTime.now().minusMinutes(1))
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(leaderboardBuilder.get(contest, contest.isFrozen(now = OffsetDateTime.now()))).thenReturn(
            MockModelFactory.leaderboard(
                contestId = contest.id,
            ),
        )
        whenever(submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(frozenSubmissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(clarificationRepository.findPageByContestIdAndIsPublic(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        val root = MockEntityFactory.member(type = Member.Type.ROOT)
        whenever(memberRepository.findAllByContestIdOrRoot(contest.id)).thenReturn(listOf(root))

        val result = service.execute(BuildSpectatorDashboardUseCase.Command(contest.id))

        assertEquals(contest.id, result.contest.id)
        assertEquals(listOf(root.id), result.members.map { it.id })
        verify(leaderboardBuilder).get(contest, contest.isFrozen(now = OffsetDateTime.now()))
    }

    @Test
    fun `builds the dashboard successfully when contest is frozen`() {
        TestAuthentication.clear()
        val contest =
            MockEntityFactory.contest(
                startAt = OffsetDateTime.now().minusMinutes(1),
                frozenAt = OffsetDateTime.now().minusMinutes(1),
            )
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(leaderboardBuilder.get(contest, contest.isFrozen(now = OffsetDateTime.now()))).thenReturn(
            MockModelFactory.leaderboard(
                contestId = contest.id,
            ),
        )
        whenever(submissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(frozenSubmissionRepository.findPageByContestId(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())
        whenever(clarificationRepository.findPageByContestIdAndIsPublic(contest.id, null, Params.PAGE_SIZE)).thenReturn(emptyList())

        assertEquals(contest.id, service.execute(BuildSpectatorDashboardUseCase.Command(contest.id)).contest.id)
        verify(leaderboardBuilder).get(contest, contest.isFrozen(now = OffsetDateTime.now()))
        verify(frozenSubmissionRepository).findPageByContestId(contest.id, null, Params.PAGE_SIZE)
    }

    @Test
    fun `throws NotFoundException when contest does not exist`() {
        TestAuthentication.clear()
        val contest = MockEntityFactory.contest()
        whenever(contestRepository.findById(contest.id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.execute(BuildSpectatorDashboardUseCase.Command(contest.id))
        }
    }

    @Test
    fun `throws ForbiddenException when contest has not started`() {
        TestAuthentication.clear()
        val contest = MockEntityFactory.contest(startAt = OffsetDateTime.now().plusMinutes(1))
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildSpectatorDashboardUseCase.Command(contest.id))
        }
    }

    @Test
    fun `throws ForbiddenException when spectator is not enabled`() {
        TestAuthentication.clear()
        val contest =
            MockEntityFactory.contest(
                startAt = OffsetDateTime.now().minusMinutes(1),
                settings = Contest.Settings(isSpectatorEnabled = false),
            )
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)

        assertThrows(ForbiddenException::class.java) {
            service.execute(BuildSpectatorDashboardUseCase.Command(contest.id))
        }
    }
}

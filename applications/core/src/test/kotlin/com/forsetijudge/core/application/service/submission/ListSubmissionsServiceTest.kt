package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.ContestViewerAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime
import java.util.UUID

class ListSubmissionsServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val contestViewerAuthorizer = mock<ContestViewerAuthorizer>()
    private val service =
        ListSubmissionsService(
            contestRepository,
            submissionRepository,
            frozenSubmissionRepository,
            contestViewerAuthorizer,
            TestDateTimeUtil.system(),
        )
    private val before = UUID.randomUUID()
    private val frozenContest = MockEntityFactory.contest(frozenAt = OffsetDateTime.now().minusMinutes(1))
    private val submission = MockEntityFactory.submission()

    @Test
    fun `lists the live submissions when the contest is not frozen`() {
        val contest = MockEntityFactory.contest()
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(submissionRepository.findPageByContestId(contest.id, before, Params.PAGE_SIZE)).thenReturn(listOf(submission))

        assertEquals(listOf(submission.id), service.execute(ListSubmissionsUseCase.Command(contest.id, before)).map { it.id })
    }

    @Test
    fun `lists the frozen submissions for spectators while frozen`() {
        whenever(contestRepository.findById(frozenContest.id)).thenReturn(frozenContest)
        whenever(frozenSubmissionRepository.findPageByContestId(frozenContest.id, before, Params.PAGE_SIZE))
            .thenReturn(listOf(submission.freeze()))

        assertEquals(listOf(submission.id), service.execute(ListSubmissionsUseCase.Command(frozenContest.id, before)).map { it.id })
    }

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["CONTESTANT", "UNOFFICIAL_CONTESTANT"])
    fun `lists the frozen submissions for contestants while frozen`(type: Member.Type) {
        whenever(contestRepository.findById(frozenContest.id)).thenReturn(frozenContest)
        whenever(
            contestViewerAuthorizer.authorize(frozenContest),
        ).thenReturn(MockEntityFactory.member(contest = frozenContest, type = type))
        whenever(frozenSubmissionRepository.findPageByContestId(frozenContest.id, null, Params.PAGE_SIZE))
            .thenReturn(listOf(submission.freeze()))

        assertEquals(listOf(submission.id), service.execute(ListSubmissionsUseCase.Command(frozenContest.id)).map { it.id })
    }

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["ROOT", "ADMIN", "JUDGE", "STAFF", "AUDITOR"])
    fun `lists the live submissions for the jury while frozen`(type: Member.Type) {
        whenever(contestRepository.findById(frozenContest.id)).thenReturn(frozenContest)
        whenever(
            contestViewerAuthorizer.authorize(frozenContest),
        ).thenReturn(MockEntityFactory.member(contest = frozenContest, type = type))
        whenever(submissionRepository.findPageByContestId(frozenContest.id, null, Params.PAGE_SIZE)).thenReturn(listOf(submission))

        assertEquals(listOf(submission.id), service.execute(ListSubmissionsUseCase.Command(frozenContest.id)).map { it.id })
    }

    @Test
    fun `throws NotFoundException when the contest does not exist`() {
        assertThrows<NotFoundException> { service.execute(ListSubmissionsUseCase.Command(UUID.randomUUID())) }
    }
}

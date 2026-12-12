package com.forsetijudge.core.application.service.clarification

import com.forsetijudge.core.application.helper.ContestViewerAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.clarification.ListClarificationsUseCase
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.util.UUID

class ListClarificationsServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val clarificationRepository = mock<ClarificationRepository>()
    private val contestViewerAuthorizer = mock<ContestViewerAuthorizer>()
    private val service = ListClarificationsService(contestRepository, clarificationRepository, contestViewerAuthorizer)
    private val contest = MockEntityFactory.contest()
    private val before = UUID.randomUUID()
    private val clarification = MockEntityFactory.clarification(contest = contest)

    @BeforeEach
    fun setUp() {
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
    }

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["ROOT", "ADMIN", "JUDGE", "AUDITOR"])
    fun `lists every clarification for the jury`(type: Member.Type) {
        whenever(contestViewerAuthorizer.authorize(contest)).thenReturn(MockEntityFactory.member(contest = contest, type = type))
        whenever(clarificationRepository.findPageByContestId(contest.id, before, Params.PAGE_SIZE)).thenReturn(listOf(clarification))

        assertEquals(listOf(clarification.id), service.execute(ListClarificationsUseCase.Command(contest.id, before)).map { it.id })
    }

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["CONTESTANT", "UNOFFICIAL_CONTESTANT"])
    fun `lists own and public clarifications for contestants`(type: Member.Type) {
        val member = MockEntityFactory.member(contest = contest, type = type)
        whenever(contestViewerAuthorizer.authorize(contest)).thenReturn(member)
        whenever(
            clarificationRepository.findPageByContestIdAndMemberIdOrIsPublic(contest.id, member.id, before, Params.PAGE_SIZE),
        ).thenReturn(listOf(clarification))

        assertEquals(listOf(clarification.id), service.execute(ListClarificationsUseCase.Command(contest.id, before)).map { it.id })
    }

    @Test
    fun `lists public clarifications for staff`() {
        whenever(
            contestViewerAuthorizer.authorize(contest),
        ).thenReturn(MockEntityFactory.member(contest = contest, type = Member.Type.STAFF))
        whenever(
            clarificationRepository.findPageByContestIdAndIsPublic(contest.id, before, Params.PAGE_SIZE),
        ).thenReturn(listOf(clarification))

        assertEquals(listOf(clarification.id), service.execute(ListClarificationsUseCase.Command(contest.id, before)).map { it.id })
    }

    @Test
    fun `lists public clarifications for spectators`() {
        whenever(contestViewerAuthorizer.authorize(contest)).thenReturn(null)
        whenever(
            clarificationRepository.findPageByContestIdAndIsPublic(contest.id, null, Params.PAGE_SIZE),
        ).thenReturn(listOf(clarification))

        assertEquals(listOf(clarification.id), service.execute(ListClarificationsUseCase.Command(contest.id)).map { it.id })
    }

    @Test
    fun `throws NotFoundException when the contest does not exist`() {
        assertThrows<NotFoundException> { service.execute(ListClarificationsUseCase.Command(UUID.randomUUID())) }
    }
}

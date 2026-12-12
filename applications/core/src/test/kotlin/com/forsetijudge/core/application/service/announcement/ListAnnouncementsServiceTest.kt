package com.forsetijudge.core.application.service.announcement

import com.forsetijudge.core.application.helper.ContestViewerAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.announcement.ListAnnouncementsUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.util.UUID

class ListAnnouncementsServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val announcementRepository = mock<AnnouncementRepository>()
    private val contestViewerAuthorizer = mock<ContestViewerAuthorizer>()
    private val service = ListAnnouncementsService(contestRepository, announcementRepository, contestViewerAuthorizer)
    private val contest = MockEntityFactory.contest()

    @Test
    fun `lists the page of announcements before the cursor`() {
        val before = UUID.randomUUID()
        val announcement = MockEntityFactory.announcement(contest = contest)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(announcementRepository.findPageByContestId(contest.id, before, Params.PAGE_SIZE)).thenReturn(listOf(announcement))

        val result = service.execute(ListAnnouncementsUseCase.Command(contest.id, before))

        assertEquals(listOf(announcement.id), result.map { it.id })
        verify(contestViewerAuthorizer).authorize(contest)
    }

    @Test
    fun `throws NotFoundException when the contest does not exist`() {
        assertThrows<NotFoundException> { service.execute(ListAnnouncementsUseCase.Command(contest.id)) }
    }

    @Test
    fun `does not list when the viewer cannot read the contest`() {
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(contestViewerAuthorizer.authorize(contest)).thenThrow(ForbiddenException("no"))

        assertThrows<ForbiddenException> { service.execute(ListAnnouncementsUseCase.Command(contest.id)) }
        verify(announcementRepository, never()).findPageByContestId(any(), anyOrNull(), any())
    }
}

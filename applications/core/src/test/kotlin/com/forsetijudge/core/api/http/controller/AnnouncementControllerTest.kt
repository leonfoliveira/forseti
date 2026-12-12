package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.response.announcement.toResponseDTO
import com.forsetijudge.core.port.input.usecase.announcement.CreateAnnouncementUseCase
import com.forsetijudge.core.port.input.usecase.announcement.ListAnnouncementsUseCase
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID

class AnnouncementControllerTest {
    val createAnnouncementUseCase = mock<CreateAnnouncementUseCase>()
    val listAnnouncementsUseCase = mock<ListAnnouncementsUseCase>()
    val mvc = MockMvcTestSupport.mvc(AnnouncementController(createAnnouncementUseCase, listAnnouncementsUseCase))
    val contestId = IdGenerator.getUUID()

    @Test
    fun `posts an announcement request`() {
        val contest = MockEntityFactory.contest(id = contestId)
        val member = MockEntityFactory.member(contest = contest)
        val announcement = MockEntityFactory.announcement(contest = contest, member = member)
        whenever(createAnnouncementUseCase.execute(any())).thenReturn(
            announcement.toResponseDTO(),
        )

        mvc
            .perform(
                post("/v1/contests/$contestId/announcements")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""{"text":"${announcement.text}"}"""),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(announcement.id.toString()))
            .andExpect(jsonPath("$.contest").doesNotExist())
            .andExpect(jsonPath("$.memberId").value(member.id.toString()))
            .andExpect(jsonPath("$.text").value(announcement.text))

        verify(createAnnouncementUseCase).execute(
            CreateAnnouncementUseCase.Command(
                contestId = contestId,
                text = announcement.text,
            ),
        )
    }

    @Test
    fun `lists announcements before a cursor`() {
        val before = UUID.randomUUID()
        val item = MockEntityFactory.announcement().toResponseDTO()
        whenever(listAnnouncementsUseCase.execute(any())).thenReturn(listOf(item))

        mvc
            .perform(get("/v1/contests/$contestId/announcements").param("before", before.toString()))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(item.id.toString()))

        verify(listAnnouncementsUseCase).execute(ListAnnouncementsUseCase.Command(contestId = contestId, before = before))
    }

    @Test
    fun `lists the newest announcements without a cursor`() {
        whenever(listAnnouncementsUseCase.execute(any())).thenReturn(emptyList())

        mvc.perform(get("/v1/contests/$contestId/announcements")).andExpect(status().isOk)

        verify(listAnnouncementsUseCase).execute(ListAnnouncementsUseCase.Command(contestId = contestId, before = null))
    }
}

package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.response.balloon.toResponseDTO
import com.forsetijudge.core.port.input.usecase.balloon.DeliverBalloonUseCase
import com.forsetijudge.core.port.input.usecase.balloon.ListBalloonsUseCase
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status

class BalloonControllerTest {
    private val listBalloonsUseCase = mock<ListBalloonsUseCase>()
    private val deliverBalloonUseCase = mock<DeliverBalloonUseCase>()

    private val mvc = MockMvcTestSupport.mvc(BalloonController(listBalloonsUseCase, deliverBalloonUseCase))

    private val contestId = IdGenerator.getUUID()

    @Test
    fun `routes list requests with the page cursor`() {
        val balloon = MockEntityFactory.balloon()
        val before = IdGenerator.getUUID()
        whenever(listBalloonsUseCase.execute(any())).thenReturn(listOf(balloon.toResponseDTO()))

        mvc
            .perform(get("/v1/contests/$contestId/balloons").param("before", before.toString()))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(balloon.id.toString()))

        verify(listBalloonsUseCase).execute(ListBalloonsUseCase.Command(contestId = contestId, before = before))
    }

    @Test
    fun `routes deliver requests with the version`() {
        val balloon = MockEntityFactory.balloon()
        whenever(deliverBalloonUseCase.execute(any())).thenReturn(balloon.toResponseDTO())

        mvc
            .perform(
                patch("/v1/contests/$contestId/balloons/${balloon.id}:deliver")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""{"version":3}"""),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(balloon.id.toString()))

        verify(deliverBalloonUseCase).execute(
            DeliverBalloonUseCase.Command(contestId = contestId, balloonId = balloon.id, version = 3L),
        )
    }
}

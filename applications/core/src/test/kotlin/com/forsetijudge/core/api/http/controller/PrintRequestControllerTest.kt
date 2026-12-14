package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.response.printrequest.toResponseDTO
import com.forsetijudge.core.port.input.usecase.printrequest.CreatePrintRequestUseCase
import com.forsetijudge.core.port.input.usecase.printrequest.ListPrintRequestsUseCase
import com.forsetijudge.core.port.input.usecase.printrequest.UpdateStatusPrintRequestUseCase
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID

class PrintRequestControllerTest {
    private val createPrintRequestUseCase = mock<CreatePrintRequestUseCase>()
    private val updateStatusPrintRequestUseCase = mock<UpdateStatusPrintRequestUseCase>()
    private val listPrintRequestsUseCase = mock<ListPrintRequestsUseCase>()

    private val mvc =
        MockMvcTestSupport.mvc(PrintRequestController(createPrintRequestUseCase, updateStatusPrintRequestUseCase, listPrintRequestsUseCase))

    private val contestId = IdGenerator.getUUID()

    @Test
    fun `routes create print request requests and returns response bodies`() {
        val printRequest = MockEntityFactory.printRequest()
        whenever(createPrintRequestUseCase.execute(any())).thenReturn(
            printRequest.toResponseDTO(),
        )

        val attachmentId = IdGenerator.getUUID()
        mvc
            .perform(
                post("/v1/contests/$contestId/print-requests")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""{"attachmentId":"$attachmentId"}"""),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(printRequest.id.toString()))

        verify(createPrintRequestUseCase).execute(
            CreatePrintRequestUseCase.Command(
                contestId = contestId,
                attachmentId = attachmentId,
            ),
        )
    }

    @Test
    fun `routes update print request requests and returns response bodies`() {
        val printRequest = MockEntityFactory.printRequest()
        whenever(updateStatusPrintRequestUseCase.execute(any())).thenReturn(
            printRequest.toResponseDTO(),
        )

        val printRequestId = IdGenerator.getUUID()
        mvc
            .perform(
                patch("/v1/contests/$contestId/print-requests/$printRequestId/status")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""{"version":1,"status":"COMPLETED"}"""),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(printRequest.id.toString()))

        verify(updateStatusPrintRequestUseCase).execute(
            UpdateStatusPrintRequestUseCase.Command(
                contestId = contestId,
                printRequestId = printRequestId,
                version = 1L,
                status = PrintRequest.Status.COMPLETED,
            ),
        )
    }

    @Test
    fun `lists print requests before a cursor`() {
        val before = UUID.randomUUID()
        val item = MockMvcTestSupport.printRequestResponse()
        whenever(listPrintRequestsUseCase.execute(any())).thenReturn(listOf(item))

        mvc
            .perform(get("/v1/contests/$contestId/print-requests").param("before", before.toString()))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(item.id.toString()))

        verify(listPrintRequestsUseCase).execute(ListPrintRequestsUseCase.Command(contestId = contestId, before = before))
    }

    @Test
    fun `lists the newest print requests without a cursor`() {
        whenever(listPrintRequestsUseCase.execute(any())).thenReturn(emptyList())

        mvc.perform(get("/v1/contests/$contestId/print-requests")).andExpect(status().isOk)

        verify(listPrintRequestsUseCase).execute(ListPrintRequestsUseCase.Command(contestId = contestId, before = null))
    }
}

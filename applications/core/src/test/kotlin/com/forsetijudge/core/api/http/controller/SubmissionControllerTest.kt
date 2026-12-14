package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.dto.response.submission.toResponseDTO
import com.forsetijudge.core.port.input.usecase.submission.CreateSubmissionUseCase
import com.forsetijudge.core.port.input.usecase.submission.ListMemberSubmissionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsWithCodeAndExecutionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsWithCodeUseCase
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionUseCase
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.UpdateSubmissionAnswerUseCase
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

class SubmissionControllerTest {
    private val create = mock<CreateSubmissionUseCase>()
    private val resubmit = mock<ResubmitSubmissionUseCase>()
    private val resubmitAll = mock<ResubmitSubmissionsUseCase>()
    private val updateAnswer = mock<UpdateSubmissionAnswerUseCase>()
    private val list = mock<ListSubmissionsUseCase>()
    private val listMine = mock<ListMemberSubmissionsUseCase>()
    private val listWithCode = mock<ListSubmissionsWithCodeUseCase>()
    private val listFull = mock<ListSubmissionsWithCodeAndExecutionsUseCase>()
    private val mvc =
        MockMvcTestSupport.mvc(
            SubmissionController(create, resubmit, resubmitAll, updateAnswer, list, listMine, listWithCode, listFull),
        )
    private val contestId = UUID.randomUUID()
    private val submissionId = UUID.randomUUID()
    private val problemId = UUID.randomUUID()
    private val codeId = UUID.randomUUID()

    @Test
    fun `posts a submission request and maps code attachment`() {
        whenever(create.execute(any())).thenReturn(
            MockMvcTestSupport.submissionResponse(
                id = submissionId,
                problemId = problemId,
                codeId = codeId,
            ),
        )

        mvc
            .perform(
                post("/v1/contests/$contestId/submissions")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """{"problemId":"$problemId","language":"CPP_17","code":{"id":"$codeId"}}""",
                    ),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(submissionId.toString()))
            .andExpect(jsonPath("$.code.id").value(codeId.toString()))

        verify(create).execute(
            CreateSubmissionUseCase.Command(
                contestId,
                problemId,
                Submission.Language.CPP_17,
                AttachmentCommandDTO(codeId),
            ),
        )
    }

    @Test
    fun `resubmits a submission using both route ids`() {
        whenever(resubmit.execute(any())).thenReturn(
            MockMvcTestSupport.submissionWithExecutionsResponse(
                id = submissionId,
            ),
        )

        mvc
            .perform(
                patch(
                    "/v1/contests/$contestId/submissions/$submissionId:resubmit",
                ).contentType(MediaType.APPLICATION_JSON).content("""{"version":1}"""),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(submissionId.toString()))

        verify(resubmit).execute(ResubmitSubmissionUseCase.Command(contestId, submissionId, 1L))
    }

    @Test
    fun `resubmits the submissions matching the filters of the body`() {
        val memberId = UUID.randomUUID()
        whenever(resubmitAll.execute(any())).thenReturn(
            listOf(MockMvcTestSupport.submissionWithExecutionsResponse(id = submissionId)),
        )

        mvc
            .perform(
                post("/v1/contests/$contestId/submissions:resubmit")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""{"memberId":"$memberId","problemId":"$problemId","status":"FAILED"}"""),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(submissionId.toString()))

        verify(resubmitAll).execute(
            ResubmitSubmissionsUseCase.Command(contestId, memberId, problemId, Submission.Status.FAILED),
        )
    }

    @Test
    fun `resubmits every submission when the body has no filters`() {
        whenever(resubmitAll.execute(any())).thenReturn(emptyList())

        mvc
            .perform(
                post("/v1/contests/$contestId/submissions:resubmit")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{}"),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.length()").value(0))

        verify(resubmitAll).execute(ResubmitSubmissionsUseCase.Command(contestId))
    }

    @Test
    fun `updates submission answer from request body`() {
        whenever(updateAnswer.execute(any())).thenReturn(
            MockMvcTestSupport.submissionWithExecutionsResponse(
                id = submissionId,
            ),
        )

        mvc
            .perform(
                patch("/v1/contests/$contestId/submissions/$submissionId:update-answer")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""{"version":1,"answer":"ACCEPTED"}"""),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.answer").value("ACCEPTED"))

        verify(updateAnswer).execute(
            UpdateSubmissionAnswerUseCase.Command(
                contestId,
                submissionId,
                1L,
                Submission.Answer.ACCEPTED,
            ),
        )
    }

    @Test
    fun `lists submissions before a cursor`() {
        val before = UUID.randomUUID()
        val item = MockEntityFactory.submission().toResponseDTO()
        whenever(list.execute(any())).thenReturn(listOf(item))

        mvc
            .perform(get("/v1/contests/$contestId/submissions").param("before", before.toString()))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(item.id.toString()))

        verify(list).execute(ListSubmissionsUseCase.Command(contestId = contestId, before = before))
    }

    @Test
    fun `lists the newest submissions without a cursor`() {
        whenever(list.execute(any())).thenReturn(emptyList())

        mvc.perform(get("/v1/contests/$contestId/submissions")).andExpect(status().isOk)

        verify(list).execute(ListSubmissionsUseCase.Command(contestId = contestId, before = null))
    }

    @Test
    fun `lists member submissions before a cursor`() {
        val before = UUID.randomUUID()
        val item = MockMvcTestSupport.submissionResponse()
        whenever(listMine.execute(any())).thenReturn(listOf(item))

        mvc
            .perform(get("/v1/contests/$contestId/submissions/mine").param("before", before.toString()))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(item.id.toString()))

        verify(listMine).execute(ListMemberSubmissionsUseCase.Command(contestId = contestId, before = before))
    }

    @Test
    fun `lists the newest member submissions without a cursor`() {
        whenever(listMine.execute(any())).thenReturn(emptyList())

        mvc.perform(get("/v1/contests/$contestId/submissions/mine")).andExpect(status().isOk)

        verify(listMine).execute(ListMemberSubmissionsUseCase.Command(contestId = contestId, before = null))
    }

    @Test
    fun `lists submissions with code before a cursor`() {
        val before = UUID.randomUUID()
        val item = MockMvcTestSupport.submissionWithCodeResponse()
        whenever(listWithCode.execute(any())).thenReturn(listOf(item))

        mvc
            .perform(get("/v1/contests/$contestId/submissions/with-code").param("before", before.toString()))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(item.id.toString()))

        verify(listWithCode).execute(ListSubmissionsWithCodeUseCase.Command(contestId = contestId, before = before))
    }

    @Test
    fun `lists the newest submissions with code without a cursor`() {
        whenever(listWithCode.execute(any())).thenReturn(emptyList())

        mvc.perform(get("/v1/contests/$contestId/submissions/with-code")).andExpect(status().isOk)

        verify(listWithCode).execute(ListSubmissionsWithCodeUseCase.Command(contestId = contestId, before = null))
    }

    @Test
    fun `lists submissions with executions before a cursor`() {
        val before = UUID.randomUUID()
        val item = MockMvcTestSupport.submissionWithExecutionsResponse()
        whenever(listFull.execute(any())).thenReturn(listOf(item))

        mvc
            .perform(get("/v1/contests/$contestId/submissions/full").param("before", before.toString()))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(item.id.toString()))

        verify(listFull).execute(ListSubmissionsWithCodeAndExecutionsUseCase.Command(contestId = contestId, before = before))
    }

    @Test
    fun `lists the newest submissions with executions without a cursor`() {
        whenever(listFull.execute(any())).thenReturn(emptyList())

        mvc.perform(get("/v1/contests/$contestId/submissions/full")).andExpect(status().isOk)

        verify(listFull).execute(ListSubmissionsWithCodeAndExecutionsUseCase.Command(contestId = contestId, before = null))
    }
}

package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.input.usecase.contest.CreateContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.DeleteContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.FindAllContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.FindContestBySlugUseCase
import com.forsetijudge.core.port.input.usecase.contest.ForceEndContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.ForceStartContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.FreezeContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.PauseContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.ResumeContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.UnfreezeContestUseCase
import com.forsetijudge.core.port.input.usecase.contest.UpdateContestUseCase
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.content
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.time.OffsetDateTime
import java.util.UUID

class ContestControllerTest {
    private val findBySlug = mock<FindContestBySlugUseCase>()
    private val findAll = mock<FindAllContestUseCase>()
    private val create = mock<CreateContestUseCase>()
    private val update = mock<UpdateContestUseCase>()
    private val forceStart = mock<ForceStartContestUseCase>()
    private val forceEnd = mock<ForceEndContestUseCase>()
    private val freeze = mock<FreezeContestUseCase>()
    private val unfreeze = mock<UnfreezeContestUseCase>()
    private val pause = mock<PauseContestUseCase>()
    private val resume = mock<ResumeContestUseCase>()
    private val delete = mock<DeleteContestUseCase>()
    private val mvc =
        MockMvcTestSupport.mvc(
            ContestController(findBySlug, findAll, create, update, forceStart, forceEnd, freeze, unfreeze, pause, resume, delete),
        )
    private val contestId = UUID.randomUUID()
    private val timestamp = OffsetDateTime.parse("2026-10-02T12:00:00Z")

    @Test
    fun `gets contest by slug and lists contests`() {
        val response = MockMvcTestSupport.contestResponse(contestId)
        whenever(findBySlug.execute(any())).thenReturn(response)
        whenever(findAll.execute()).thenReturn(listOf(response))

        mvc
            .perform(get("/v1/contests/slug/spring-cup"))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.slug").value("sample-contest"))
        verify(findBySlug).execute(FindContestBySlugUseCase.Command("spring-cup"))

        mvc
            .perform(get("/v1/contests"))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(contestId.toString()))
        verify(findAll).execute()
    }

    @Test
    fun `creates contest from JSON request`() {
        val startAt = timestamp.plusHours(1)
        val endAt = timestamp.plusHours(3)
        whenever(create.execute(any())).thenReturn(MockMvcTestSupport.contestResponse(contestId))

        mvc
            .perform(
                post("/v1/contests")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """{"slug":"spring-cup","title":"Spring Cup","languages":["CPP_17"],"startAt":"$startAt","endAt":"$endAt"}""",
                    ),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(contestId.toString()))

        verify(create).execute(
            CreateContestUseCase.Command(
                "spring-cup",
                "Spring Cup",
                listOf(Submission.Language.CPP_17),
                startAt,
                endAt,
            ),
        )
    }

    @Test
    fun `updates contest and maps nested member and problem requests`() {
        val memberId = UUID.randomUUID()
        val descriptionId = UUID.randomUUID()
        val testCasesId = UUID.randomUUID()
        val checkerId = UUID.randomUUID()
        val startAt = timestamp.plusHours(1)
        val endAt = timestamp.plusHours(3)
        whenever(update.execute(any())).thenReturn(MockMvcTestSupport.contestWithDetailsResponse(contestId))

        mvc
            .perform(
                put("/v1/contests/$contestId")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
                        {
                          "version":1,
                          "slug":"spring-cup",
                          "title":"Spring Cup",
                          "languages":["CPP_17"],
                          "startAt":"$startAt",
                          "endAt":"$endAt",
                          "ipCIDRs":["192.168.0.1/24"],
                          "settings":{
                            "autoJudgeMode": "ENABLED",
                            "isClarificationEnabled":true,
                            "isPrintRequestEnabled":true,
                            "isBalloonEnabled":true,
                            "isSpectatorEnabled":true
                          },
                          "members":[{"id":"$memberId","type":"ADMIN","name":"Coach","login":"coach","password":"pw"}],
                          "problems":[{"letter":"A","color":"#123456","title":"Warmup","description":{"id":"$descriptionId"},"timeLimitMs":1000,"memoryLimitMb":256,"testCases":{"id":"$testCasesId"},"checkerType":"FLOAT","floatTolerance":0.000001},{"letter":"B","color":"#654321","title":"Any","description":{"id":"$descriptionId"},"timeLimitMs":1000,"memoryLimitMb":256,"testCases":{"id":"$testCasesId"},"checkerType":"CUSTOM","checker":{"id":"$checkerId"},"checkerLanguage":"PYTHON_312"}]
                        }
                        """.trimIndent(),
                    ),
            ).andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(contestId.toString()))

        verify(update).execute(
            UpdateContestUseCase.Command(
                contestId = contestId,
                version = 1L,
                slug = "spring-cup",
                title = "Spring Cup",
                languages = listOf(Submission.Language.CPP_17),
                startAt = startAt,
                endAt = endAt,
                autoFreezeAt = null,
                ipCIDRs = listOf("192.168.0.1/24"),
                settings =
                    UpdateContestUseCase.Command.Settings(
                        autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                        isClarificationEnabled = true,
                        isPrintRequestEnabled = true,
                        isBalloonEnabled = true,
                        isSpectatorEnabled = true,
                    ),
                members =
                    listOf(
                        UpdateContestUseCase.Command.Member(
                            memberId,
                            Member.Type.ADMIN,
                            "Coach",
                            "coach",
                            "pw",
                        ),
                    ),
                problems =
                    listOf(
                        UpdateContestUseCase.Command.Problem(
                            id = null,
                            letter = 'A',
                            color = "#123456",
                            title = "Warmup",
                            description = AttachmentCommandDTO(descriptionId),
                            timeLimitMs = 1000,
                            memoryLimitMb = 256,
                            testCases = AttachmentCommandDTO(testCasesId),
                            checkerType = Problem.CheckerType.FLOAT,
                            floatTolerance = 1e-6,
                        ),
                        UpdateContestUseCase.Command.Problem(
                            id = null,
                            letter = 'B',
                            color = "#654321",
                            title = "Any",
                            description = AttachmentCommandDTO(descriptionId),
                            timeLimitMs = 1000,
                            memoryLimitMb = 256,
                            testCases = AttachmentCommandDTO(testCasesId),
                            checkerType = Problem.CheckerType.CUSTOM,
                            checker = AttachmentCommandDTO(checkerId),
                            checkerLanguage = Submission.Language.PYTHON_312,
                        ),
                    ),
            ),
        )
    }

    @Test
    fun `routes force start and end with contest id`() {
        val response = MockMvcTestSupport.contestWithDetailsResponse(contestId)
        whenever(forceStart.execute(any())).thenReturn(response)
        whenever(forceEnd.execute(any())).thenReturn(response)

        mvc
            .perform(patch("/v1/contests/$contestId:force-start").contentType(MediaType.APPLICATION_JSON).content("""{"version":1}"""))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(contestId.toString()))
        verify(forceStart).execute(ForceStartContestUseCase.Command(contestId, 1L))

        mvc
            .perform(patch("/v1/contests/$contestId:force-end").contentType(MediaType.APPLICATION_JSON).content("""{"version":1}"""))
            .andExpect(status().isOk)
        verify(forceEnd).execute(ForceEndContestUseCase.Command(contestId, 1L))
    }

    @Test
    fun `routes freeze and unfreeze with contest id`() {
        val response = MockMvcTestSupport.contestWithDetailsResponse(contestId)
        whenever(freeze.execute(any())).thenReturn(response)
        whenever(unfreeze.execute(any())).thenReturn(response)

        mvc
            .perform(patch("/v1/contests/$contestId:freeze").contentType(MediaType.APPLICATION_JSON).content("""{"version":1}"""))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(contestId.toString()))
        verify(freeze).execute(FreezeContestUseCase.Command(contestId, 1L))

        mvc
            .perform(patch("/v1/contests/$contestId:unfreeze").contentType(MediaType.APPLICATION_JSON).content("""{"version":1}"""))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(contestId.toString()))
        verify(unfreeze).execute(UnfreezeContestUseCase.Command(contestId, 1L))
    }

    @Test
    fun `routes pause and resume with contest id`() {
        val response = MockMvcTestSupport.contestWithDetailsResponse(contestId)
        whenever(pause.execute(any())).thenReturn(response)
        whenever(resume.execute(any())).thenReturn(response)

        mvc
            .perform(patch("/v1/contests/$contestId:pause").contentType(MediaType.APPLICATION_JSON).content("""{"version":1}"""))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(contestId.toString()))
        verify(pause).execute(PauseContestUseCase.Command(contestId, 1L))

        mvc
            .perform(patch("/v1/contests/$contestId:resume").contentType(MediaType.APPLICATION_JSON).content("""{"version":1}"""))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.id").value(contestId.toString()))
        verify(resume).execute(ResumeContestUseCase.Command(contestId, 1L))
    }

    @Test
    fun `deletes contest and returns no content`() {
        mvc
            .perform(delete("/v1/contests/$contestId"))
            .andExpect(status().isNoContent)
            .andExpect(content().string(""))

        verify(delete).execute(DeleteContestUseCase.Command(contestId))
    }
}

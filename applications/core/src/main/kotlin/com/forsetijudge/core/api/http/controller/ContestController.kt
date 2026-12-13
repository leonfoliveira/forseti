package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.api.http.dto.request.common.VersionRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.contest.CreateContestRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.contest.UpdateContestRequestBodyDTO
import com.forsetijudge.core.api.util.RequiresEntitlement
import com.forsetijudge.core.domain.model.Entitlement
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.dto.response.contest.ContestResponseDTO
import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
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
import com.forsetijudge.core.util.SafeLogger
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/v1")
@Suppress("unused")
class ContestController(
    private val findContestBySlugUseCase: FindContestBySlugUseCase,
    private val findAllContestUseCase: FindAllContestUseCase,
    private val createContestUseCase: CreateContestUseCase,
    private val updateContestUseCase: UpdateContestUseCase,
    private val forceStartContestUseCase: ForceStartContestUseCase,
    private val forceEndContestUseCase: ForceEndContestUseCase,
    private val freezeContestUseCase: FreezeContestUseCase,
    private val unfreezeContestUseCase: UnfreezeContestUseCase,
    private val pauseContestUseCase: PauseContestUseCase,
    private val resumeContestUseCase: ResumeContestUseCase,
    private val deleteContestUseCase: DeleteContestUseCase,
) {
    private val logger = SafeLogger(this::class)

    @GetMapping("/contests/slug/{slug}")
    fun findBySlug(
        @PathVariable slug: String,
    ): ResponseEntity<ContestResponseDTO> {
        logger.info("[GET] /v1/contests/slug/$slug")
        val contest =
            findContestBySlugUseCase.execute(
                FindContestBySlugUseCase.Command(slug = slug),
            )
        return ResponseEntity.ok(contest)
    }

    @GetMapping("/contests")
    @RequiresEntitlement(Entitlement.CONTEST_LIST)
    fun findAll(): ResponseEntity<List<ContestResponseDTO>> {
        logger.info("[GET] /v1/contests")
        val contests = findAllContestUseCase.execute()
        return ResponseEntity.ok(contests)
    }

    @PostMapping("/contests")
    @RequiresEntitlement(Entitlement.CONTEST_CREATE)
    fun create(
        @RequestBody body: CreateContestRequestBodyDTO,
    ): ResponseEntity<ContestResponseDTO> {
        logger.info("[POST] /v1/contests")
        val contest =
            createContestUseCase.execute(
                CreateContestUseCase.Command(
                    slug = body.slug,
                    title = body.title,
                    languages = body.languages,
                    startAt = body.startAt,
                    endAt = body.endAt,
                ),
            )
        return ResponseEntity.ok(contest)
    }

    @PutMapping("/contests/{contestId}")
    @RequiresEntitlement(Entitlement.CONTEST_UPDATE)
    fun updateContest(
        @PathVariable contestId: UUID,
        @RequestBody body: UpdateContestRequestBodyDTO,
    ): ResponseEntity<ContestWithMembersAndProblemsResponseDTO> {
        logger.info("[PUT] /v1/contests/$contestId")
        val contest =
            updateContestUseCase.execute(
                UpdateContestUseCase.Command(
                    contestId = contestId,
                    version = body.version,
                    slug = body.slug,
                    title = body.title,
                    languages = body.languages,
                    startAt = body.startAt,
                    endAt = body.endAt,
                    autoFreezeAt = body.autoFreezeAt,
                    ipCIDRs = body.ipCIDRs,
                    settings =
                        UpdateContestUseCase.Command.Settings(
                            autoJudgeMode = body.settings.autoJudgeMode,
                            isClarificationEnabled = body.settings.isClarificationEnabled,
                            isPrintRequestEnabled = body.settings.isPrintRequestEnabled,
                            isBalloonEnabled = body.settings.isBalloonEnabled,
                            isSpectatorEnabled = body.settings.isSpectatorEnabled,
                        ),
                    members =
                        body.members.map {
                            UpdateContestUseCase.Command.Member(
                                id = it.id,
                                type = it.type,
                                name = it.name,
                                login = it.login,
                                password = it.password,
                                ip = it.ip,
                            )
                        },
                    problems =
                        body.problems.map {
                            UpdateContestUseCase.Command.Problem(
                                id = it.id,
                                letter = it.letter,
                                color = it.color,
                                title = it.title,
                                description =
                                    AttachmentCommandDTO(
                                        id = it.description.id,
                                    ),
                                timeLimitMs = it.timeLimitMs,
                                memoryLimitMb = it.memoryLimitMb,
                                testCases =
                                    AttachmentCommandDTO(
                                        id = it.testCases.id,
                                    ),
                                checkerType = it.checkerType,
                                floatTolerance = it.floatTolerance,
                                checker = it.checker?.let { checker -> AttachmentCommandDTO(id = checker.id) },
                                checkerLanguage = it.checkerLanguage,
                            )
                        },
                ),
            )
        return ResponseEntity.ok(contest)
    }

    @PatchMapping("/contests/{contestId}:force-start")
    @RequiresEntitlement(Entitlement.CONTEST_FORCE_START)
    fun forceStart(
        @PathVariable contestId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<ContestWithMembersAndProblemsResponseDTO> {
        logger.info("[PUT] /v1/contests/$contestId:force-start")
        val contest =
            forceStartContestUseCase.execute(
                ForceStartContestUseCase.Command(contestId, body.version),
            )
        return ResponseEntity.ok(contest)
    }

    @PatchMapping("/contests/{contestId}:force-end")
    @RequiresEntitlement(Entitlement.CONTEST_FORCE_END)
    fun forceEnd(
        @PathVariable contestId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<ContestWithMembersAndProblemsResponseDTO> {
        logger.info("[PUT] /v1/contests/$contestId:force-end")
        val contest =
            forceEndContestUseCase.execute(
                ForceEndContestUseCase.Command(contestId, body.version),
            )
        return ResponseEntity.ok(contest)
    }

    @PatchMapping("/contests/{contestId}:freeze")
    @RequiresEntitlement(Entitlement.CONTEST_FREEZE)
    fun freeze(
        @PathVariable contestId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<ContestWithMembersAndProblemsResponseDTO> {
        logger.info("[PATCH] /v1/contests/$contestId:freeze")
        val contest =
            freezeContestUseCase.execute(
                FreezeContestUseCase.Command(contestId, body.version),
            )
        return ResponseEntity.ok(contest)
    }

    @PatchMapping("/contests/{contestId}:unfreeze")
    @RequiresEntitlement(Entitlement.CONTEST_UNFREEZE)
    fun unfreeze(
        @PathVariable contestId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<ContestWithMembersAndProblemsResponseDTO> {
        logger.info("[PATCH] /v1/contests/$contestId:unfreeze")
        val contest =
            unfreezeContestUseCase.execute(
                UnfreezeContestUseCase.Command(contestId, body.version),
            )
        return ResponseEntity.ok(contest)
    }

    @PatchMapping("/contests/{contestId}:pause")
    @RequiresEntitlement(Entitlement.CONTEST_PAUSE)
    fun pause(
        @PathVariable contestId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<ContestWithMembersAndProblemsResponseDTO> {
        logger.info("[PATCH] /v1/contests/$contestId:pause")
        val contest =
            pauseContestUseCase.execute(
                PauseContestUseCase.Command(contestId, body.version),
            )
        return ResponseEntity.ok(contest)
    }

    @PatchMapping("/contests/{contestId}:resume")
    @RequiresEntitlement(Entitlement.CONTEST_RESUME)
    fun resume(
        @PathVariable contestId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<ContestWithMembersAndProblemsResponseDTO> {
        logger.info("[PATCH] /v1/contests/$contestId:resume")
        val contest =
            resumeContestUseCase.execute(
                ResumeContestUseCase.Command(contestId, body.version),
            )
        return ResponseEntity.ok(contest)
    }

    @DeleteMapping("/contests/{contestId}")
    @RequiresEntitlement(Entitlement.CONTEST_DELETE)
    fun delete(
        @PathVariable contestId: UUID,
    ): ResponseEntity<Void> {
        logger.info("[DELETE] /v1/contests/$contestId")
        deleteContestUseCase.execute(
            DeleteContestUseCase.Command(contestId),
        )
        return ResponseEntity.noContent().build()
    }
}

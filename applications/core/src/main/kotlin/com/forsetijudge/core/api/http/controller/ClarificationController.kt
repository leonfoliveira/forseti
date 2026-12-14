package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.api.http.dto.request.clarification.AnswerClarificationRequestBody
import com.forsetijudge.core.api.http.dto.request.clarification.CreateClarificationRequestBody
import com.forsetijudge.core.api.http.dto.request.common.VersionRequestBodyDTO
import com.forsetijudge.core.api.util.RequiresEntitlement
import com.forsetijudge.core.domain.model.Entitlement
import com.forsetijudge.core.port.dto.response.clarification.ClarificationResponseDTO
import com.forsetijudge.core.port.input.usecase.clarification.AnswerClarificationUseCase
import com.forsetijudge.core.port.input.usecase.clarification.CreateClarificationUseCase
import com.forsetijudge.core.port.input.usecase.clarification.ListClarificationsUseCase
import com.forsetijudge.core.port.input.usecase.clarification.PublishClarificationUseCase
import com.forsetijudge.core.util.SafeLogger
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/v1")
@Suppress("unused")
class ClarificationController(
    private val answerClarificationUseCase: AnswerClarificationUseCase,
    private val createClarificationUseCase: CreateClarificationUseCase,
    private val publishClarificationUseCase: PublishClarificationUseCase,
    private val listClarificationsUseCase: ListClarificationsUseCase,
) {
    private val logger = SafeLogger(this::class)

    @GetMapping("/contests/{contestId}/clarifications")
    fun list(
        @PathVariable contestId: UUID,
        @RequestParam(required = false) before: UUID?,
    ): ResponseEntity<List<ClarificationResponseDTO>> {
        logger.info("[GET] /v1/contests/$contestId/clarifications")
        val items = listClarificationsUseCase.execute(ListClarificationsUseCase.Command(contestId = contestId, before = before))
        return ResponseEntity.ok(items)
    }

    @PostMapping("/contests/{contestId}/clarifications")
    @RequiresEntitlement(Entitlement.CLARIFICATION_CREATE)
    fun create(
        @PathVariable contestId: UUID,
        @RequestBody body: CreateClarificationRequestBody,
    ): ResponseEntity<ClarificationResponseDTO> {
        logger.info("[POST] /v1/contests/{contestId}/clarifications")
        val clarification =
            createClarificationUseCase.execute(
                CreateClarificationUseCase.Command(
                    contestId = contestId,
                    problemId = body.problemId,
                    text = body.text,
                ),
            )
        return ResponseEntity.ok(clarification)
    }

    @PatchMapping("/contests/{contestId}/clarifications/{clarificationId}/answer")
    @RequiresEntitlement(Entitlement.CLARIFICATION_ANSWER)
    fun answer(
        @PathVariable contestId: UUID,
        @PathVariable clarificationId: UUID,
        @RequestBody body: AnswerClarificationRequestBody,
    ): ResponseEntity<ClarificationResponseDTO> {
        logger.info("[POST] /v1/contests/{contestId}/clarifications/{clarificationId}/answer")
        val clarification =
            answerClarificationUseCase.execute(
                AnswerClarificationUseCase.Command(
                    contestId = contestId,
                    clarificationId = clarificationId,
                    version = body.version,
                    text = body.text,
                ),
            )
        return ResponseEntity.ok(clarification)
    }

    @PatchMapping("/contests/{contestId}/clarifications/{clarificationId}/publish")
    @RequiresEntitlement(Entitlement.CLARIFICATION_PUBLISH)
    fun publish(
        @PathVariable contestId: UUID,
        @PathVariable clarificationId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<ClarificationResponseDTO> {
        logger.info("[POST] /v1/contests/{contestId}/clarifications/{clarificationId}/publish")
        val clarification =
            publishClarificationUseCase.execute(
                PublishClarificationUseCase.Command(
                    contestId = contestId,
                    clarificationId = clarificationId,
                    version = body.version,
                ),
            )
        return ResponseEntity.ok(clarification)
    }
}

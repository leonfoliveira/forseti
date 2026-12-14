package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.api.http.dto.request.common.VersionRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.submission.CreateSubmissionRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.submission.ResubmitSubmissionsRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.submission.UpdateAnswerSubmissionRequestBodyDTO
import com.forsetijudge.core.api.util.RequiresEntitlement
import com.forsetijudge.core.domain.model.Entitlement
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeResponseDTO
import com.forsetijudge.core.port.input.usecase.submission.CreateSubmissionUseCase
import com.forsetijudge.core.port.input.usecase.submission.ListMemberSubmissionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsWithCodeAndExecutionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsWithCodeUseCase
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionUseCase
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.UpdateSubmissionAnswerUseCase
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
class SubmissionController(
    private val createSubmissionUseCase: CreateSubmissionUseCase,
    private val resubmitSubmissionUseCase: ResubmitSubmissionUseCase,
    private val resubmitSubmissionsUseCase: ResubmitSubmissionsUseCase,
    private val updateSubmissionAnswerUseCase: UpdateSubmissionAnswerUseCase,
    private val listSubmissionsUseCase: ListSubmissionsUseCase,
    private val listMemberSubmissionsUseCase: ListMemberSubmissionsUseCase,
    private val listSubmissionsWithCodeUseCase: ListSubmissionsWithCodeUseCase,
    private val listSubmissionsWithCodeAndExecutionsUseCase: ListSubmissionsWithCodeAndExecutionsUseCase,
) {
    private val logger = SafeLogger(this::class)

    @GetMapping("/contests/{contestId}/submissions")
    fun list(
        @PathVariable contestId: UUID,
        @RequestParam(required = false) before: UUID?,
    ): ResponseEntity<List<SubmissionResponseDTO>> {
        logger.info("[GET] /v1/contests/$contestId/submissions")
        val items = listSubmissionsUseCase.execute(ListSubmissionsUseCase.Command(contestId = contestId, before = before))
        return ResponseEntity.ok(items)
    }

    @GetMapping("/contests/{contestId}/submissions/mine")
    @RequiresEntitlement(Entitlement.SUBMISSION_LIST_MINE)
    fun listMine(
        @PathVariable contestId: UUID,
        @RequestParam(required = false) before: UUID?,
    ): ResponseEntity<List<SubmissionWithCodeResponseDTO>> {
        logger.info("[GET] /v1/contests/$contestId/submissions/mine")
        val items = listMemberSubmissionsUseCase.execute(ListMemberSubmissionsUseCase.Command(contestId = contestId, before = before))
        return ResponseEntity.ok(items)
    }

    @GetMapping("/contests/{contestId}/submissions/with-code")
    @RequiresEntitlement(Entitlement.SUBMISSION_LIST_WITH_CODE)
    fun listWithCode(
        @PathVariable contestId: UUID,
        @RequestParam(required = false) before: UUID?,
    ): ResponseEntity<List<SubmissionWithCodeResponseDTO>> {
        logger.info("[GET] /v1/contests/$contestId/submissions/with-code")
        val items = listSubmissionsWithCodeUseCase.execute(ListSubmissionsWithCodeUseCase.Command(contestId = contestId, before = before))
        return ResponseEntity.ok(items)
    }

    @GetMapping("/contests/{contestId}/submissions/full")
    @RequiresEntitlement(Entitlement.SUBMISSION_LIST_FULL)
    fun listFull(
        @PathVariable contestId: UUID,
        @RequestParam(required = false) before: UUID?,
    ): ResponseEntity<List<SubmissionWithCodeAndExecutionsResponseDTO>> {
        logger.info("[GET] /v1/contests/$contestId/submissions/full")
        val items =
            listSubmissionsWithCodeAndExecutionsUseCase.execute(
                ListSubmissionsWithCodeAndExecutionsUseCase.Command(contestId = contestId, before = before),
            )
        return ResponseEntity.ok(items)
    }

    @PostMapping("/contests/{contestId}/submissions")
    @RequiresEntitlement(Entitlement.SUBMISSION_CREATE)
    fun create(
        @PathVariable contestId: UUID,
        @RequestBody body: CreateSubmissionRequestBodyDTO,
    ): ResponseEntity<SubmissionWithCodeResponseDTO> {
        logger.info("[POST] /v1/contests/$contestId/submissions")
        val submission =
            createSubmissionUseCase.execute(
                CreateSubmissionUseCase.Command(
                    contestId = contestId,
                    problemId = body.problemId,
                    language = body.language,
                    code = AttachmentCommandDTO(id = body.code.id),
                ),
            )
        return ResponseEntity.ok(submission)
    }

    @PostMapping("/contests/{contestId}/submissions:resubmit")
    @RequiresEntitlement(Entitlement.SUBMISSION_RESUBMIT_ALL)
    fun resubmitAll(
        @PathVariable contestId: UUID,
        @RequestBody body: ResubmitSubmissionsRequestBodyDTO,
    ): ResponseEntity<List<SubmissionWithCodeAndExecutionsResponseDTO>> {
        logger.info("[POST] /v1/contests/$contestId/submissions:resubmit")
        val submissions =
            resubmitSubmissionsUseCase.execute(
                ResubmitSubmissionsUseCase.Command(
                    contestId = contestId,
                    memberId = body.memberId,
                    problemId = body.problemId,
                    status = body.status,
                ),
            )
        return ResponseEntity.ok(submissions)
    }

    @PatchMapping("/contests/{contestId}/submissions/{submissionId}:resubmit")
    @RequiresEntitlement(Entitlement.SUBMISSION_RESUBMIT)
    fun resubmit(
        @PathVariable contestId: UUID,
        @PathVariable submissionId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<SubmissionWithCodeAndExecutionsResponseDTO> {
        logger.info("[POST] /v1/contests/$contestId/submissions/$submissionId:resubmit")
        val submission =
            resubmitSubmissionUseCase.execute(
                ResubmitSubmissionUseCase.Command(
                    contestId = contestId,
                    submissionId = submissionId,
                    version = body.version,
                ),
            )
        return ResponseEntity.ok(submission)
    }

    @PatchMapping("/contests/{contestId}/submissions/{submissionId}:update-answer")
    @RequiresEntitlement(Entitlement.SUBMISSION_UPDATE_ANSWER)
    fun updateAnswer(
        @PathVariable contestId: UUID,
        @PathVariable submissionId: UUID,
        @RequestBody body: UpdateAnswerSubmissionRequestBodyDTO,
    ): ResponseEntity<SubmissionWithCodeAndExecutionsResponseDTO> {
        logger.info("[PUT] /v1/contests/$contestId/submissions/$submissionId:update-answer")
        val submission =
            updateSubmissionAnswerUseCase.execute(
                UpdateSubmissionAnswerUseCase.Command(
                    contestId = contestId,
                    submissionId = submissionId,
                    version = body.version,
                    answer = body.answer,
                ),
            )
        return ResponseEntity.ok(submission)
    }
}

package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.api.http.dto.request.submission.CreateSubmissionRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.submission.ResubmitSubmissionsRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.submission.UpdateAnswerSubmissionRequestBodyDTO
import com.forsetijudge.core.api.util.RequiresEntitlement
import com.forsetijudge.core.domain.model.Entitlement
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeResponseDTO
import com.forsetijudge.core.port.input.usecase.submission.CreateSubmissionUseCase
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionUseCase
import com.forsetijudge.core.port.input.usecase.submission.ResubmitSubmissionsUseCase
import com.forsetijudge.core.port.input.usecase.submission.UpdateSubmissionAnswerUseCase
import com.forsetijudge.core.util.SafeLogger
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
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
) {
    private val logger = SafeLogger(this::class)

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
    ): ResponseEntity<SubmissionWithCodeAndExecutionsResponseDTO> {
        logger.info("[POST] /v1/contests/$contestId/submissions/$submissionId:resubmit")
        val submission =
            resubmitSubmissionUseCase.execute(
                ResubmitSubmissionUseCase.Command(
                    contestId = contestId,
                    submissionId = submissionId,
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
                    answer = body.answer,
                ),
            )
        return ResponseEntity.ok(submission)
    }
}

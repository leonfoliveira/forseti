package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.api.http.dto.request.printrequest.CreatePrintRequestRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.printrequest.UpdateStatusPrintRequestRequestBodyDTO
import com.forsetijudge.core.api.util.RequiresEntitlement
import com.forsetijudge.core.domain.model.Entitlement
import com.forsetijudge.core.port.dto.response.printrequest.PrintRequestResponseDTO
import com.forsetijudge.core.port.input.usecase.printrequest.CreatePrintRequestUseCase
import com.forsetijudge.core.port.input.usecase.printrequest.ListPrintRequestsUseCase
import com.forsetijudge.core.port.input.usecase.printrequest.UpdateStatusPrintRequestUseCase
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
class PrintRequestController(
    private val createPrintRequestUseCase: CreatePrintRequestUseCase,
    private val updateStatusPrintRequestUseCase: UpdateStatusPrintRequestUseCase,
    private val listPrintRequestsUseCase: ListPrintRequestsUseCase,
) {
    private val logger = SafeLogger(this::class)

    @GetMapping("/contests/{contestId}/print-requests")
    @RequiresEntitlement(Entitlement.PRINT_REQUEST_LIST)
    fun list(
        @PathVariable contestId: UUID,
        @RequestParam(required = false) before: UUID?,
    ): ResponseEntity<List<PrintRequestResponseDTO>> {
        logger.info("[GET] /v1/contests/$contestId/print-requests")
        val items = listPrintRequestsUseCase.execute(ListPrintRequestsUseCase.Command(contestId = contestId, before = before))
        return ResponseEntity.ok(items)
    }

    @PostMapping("/contests/{contestId}/print-requests")
    @RequiresEntitlement(Entitlement.PRINT_REQUEST_CREATE)
    fun createPrintRequest(
        @PathVariable contestId: UUID,
        @RequestBody body: CreatePrintRequestRequestBodyDTO,
    ): ResponseEntity<PrintRequestResponseDTO> {
        logger.info("[POST] /v1/contests/$contestId/print-requests")
        val printRequest =
            createPrintRequestUseCase.execute(
                CreatePrintRequestUseCase.Command(contestId = contestId, attachmentId = body.attachmentId),
            )
        return ResponseEntity.ok(printRequest)
    }

    @PatchMapping("/contests/{contestId}/print-requests/{printRequestId}/status")
    @RequiresEntitlement(Entitlement.PRINT_REQUEST_UPDATE_STATUS)
    fun updateStatusPrintRequest(
        @PathVariable contestId: UUID,
        @PathVariable printRequestId: UUID,
        @RequestBody body: UpdateStatusPrintRequestRequestBodyDTO,
    ): ResponseEntity<PrintRequestResponseDTO> {
        logger.info("[PATCH] /v1/contests/$contestId/print-requests/$printRequestId/status")
        val printRequest =
            updateStatusPrintRequestUseCase.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contestId,
                    printRequestId = printRequestId,
                    version = body.version,
                    status = body.status,
                ),
            )
        return ResponseEntity.ok(printRequest)
    }
}

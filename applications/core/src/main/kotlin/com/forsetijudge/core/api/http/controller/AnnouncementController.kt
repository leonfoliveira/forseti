package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.api.http.dto.request.announcement.CreateAnnouncementRequestBody
import com.forsetijudge.core.api.util.RequiresEntitlement
import com.forsetijudge.core.domain.model.Entitlement
import com.forsetijudge.core.port.dto.response.announcement.AnnouncementResponseDTO
import com.forsetijudge.core.port.input.usecase.announcement.CreateAnnouncementUseCase
import com.forsetijudge.core.port.input.usecase.announcement.ListAnnouncementsUseCase
import com.forsetijudge.core.util.SafeLogger
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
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
class AnnouncementController(
    private val createAnnouncementUseCase: CreateAnnouncementUseCase,
    private val listAnnouncementsUseCase: ListAnnouncementsUseCase,
) {
    private val logger = SafeLogger(this::class)

    @GetMapping("/contests/{contestId}/announcements")
    fun list(
        @PathVariable contestId: UUID,
        @RequestParam(required = false) before: UUID?,
    ): ResponseEntity<List<AnnouncementResponseDTO>> {
        logger.info("[GET] /v1/contests/$contestId/announcements")
        val items = listAnnouncementsUseCase.execute(ListAnnouncementsUseCase.Command(contestId = contestId, before = before))
        return ResponseEntity.ok(items)
    }

    @PostMapping("/contests/{contestId}/announcements")
    @RequiresEntitlement(Entitlement.ANNOUNCEMENT_CREATE)
    fun create(
        @PathVariable contestId: UUID,
        @RequestBody body: CreateAnnouncementRequestBody,
    ): ResponseEntity<AnnouncementResponseDTO> {
        logger.info("[POST] /v1/contests/$contestId/announcements")
        val announcement =
            createAnnouncementUseCase.execute(
                CreateAnnouncementUseCase.Command(
                    contestId = contestId,
                    text = body.text,
                ),
            )
        return ResponseEntity.ok(announcement)
    }
}

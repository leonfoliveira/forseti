package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.api.http.dto.request.common.VersionRequestBodyDTO
import com.forsetijudge.core.api.util.RequiresEntitlement
import com.forsetijudge.core.domain.model.Entitlement
import com.forsetijudge.core.port.dto.response.balloon.BalloonResponseDTO
import com.forsetijudge.core.port.input.usecase.balloon.DeliverBalloonUseCase
import com.forsetijudge.core.port.input.usecase.balloon.ListBalloonsUseCase
import com.forsetijudge.core.util.SafeLogger
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/v1")
@Suppress("unused")
class BalloonController(
    private val listBalloonsUseCase: ListBalloonsUseCase,
    private val deliverBalloonUseCase: DeliverBalloonUseCase,
) {
    private val logger = SafeLogger(this::class)

    @GetMapping("/contests/{contestId}/balloons")
    @RequiresEntitlement(Entitlement.BALLOON_LIST)
    fun list(
        @PathVariable contestId: UUID,
        @RequestParam(required = false) before: UUID?,
    ): ResponseEntity<List<BalloonResponseDTO>> {
        logger.info("[GET] /v1/contests/$contestId/balloons")
        val items = listBalloonsUseCase.execute(ListBalloonsUseCase.Command(contestId = contestId, before = before))
        return ResponseEntity.ok(items)
    }

    @PatchMapping("/contests/{contestId}/balloons/{balloonId}:deliver")
    @RequiresEntitlement(Entitlement.BALLOON_DELIVER)
    fun deliver(
        @PathVariable contestId: UUID,
        @PathVariable balloonId: UUID,
        @RequestBody body: VersionRequestBodyDTO,
    ): ResponseEntity<BalloonResponseDTO> {
        logger.info("[PATCH] /v1/contests/$contestId/balloons/$balloonId:deliver")
        val balloon =
            deliverBalloonUseCase.execute(
                DeliverBalloonUseCase.Command(contestId = contestId, balloonId = balloonId, version = body.version),
            )
        return ResponseEntity.ok(balloon)
    }
}

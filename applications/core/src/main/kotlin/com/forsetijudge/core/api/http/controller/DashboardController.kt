package com.forsetijudge.core.api.http.controller

import com.forsetijudge.core.api.util.RequiresEntitlement
import com.forsetijudge.core.domain.model.Entitlement
import com.forsetijudge.core.port.dto.response.dashboard.AdminDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.AuditorDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.ContestantDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.JudgeDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.SpectatorDashboardResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.StaffDashboardResponseDTO
import com.forsetijudge.core.port.input.usecase.dashboard.BuildAdminDashboardUseCase
import com.forsetijudge.core.port.input.usecase.dashboard.BuildAuditorDashboardUseCase
import com.forsetijudge.core.port.input.usecase.dashboard.BuildContestantDashboardUseCase
import com.forsetijudge.core.port.input.usecase.dashboard.BuildJudgeDashboardUseCase
import com.forsetijudge.core.port.input.usecase.dashboard.BuildSpectatorDashboardUseCase
import com.forsetijudge.core.port.input.usecase.dashboard.BuildStaffDashboardUseCase
import com.forsetijudge.core.util.SafeLogger
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/v1")
@Suppress("unused")
class DashboardController(
    private val buildAdminDashboardUseCase: BuildAdminDashboardUseCase,
    private val buildJudgeDashboardUseCase: BuildJudgeDashboardUseCase,
    private val buildStaffDashboardUseCase: BuildStaffDashboardUseCase,
    private val buildAuditorDashboardUseCase: BuildAuditorDashboardUseCase,
    private val buildContestantDashboardUseCase: BuildContestantDashboardUseCase,
    private val buildSpectatorDashboardUseCase: BuildSpectatorDashboardUseCase,
) {
    private val logger = SafeLogger(this::class)

    @GetMapping("/contests/{contestId}/dashboard/admin")
    @RequiresEntitlement(Entitlement.DASHBOARD_ADMIN_READ)
    fun getAdminDashboard(
        @PathVariable contestId: UUID,
    ): ResponseEntity<AdminDashboardResponseDTO> {
        logger.info("[GET] /v1/contests/$contestId/dashboard/admin")
        val dashboard =
            buildAdminDashboardUseCase.execute(
                BuildAdminDashboardUseCase.Command(contestId),
            )
        return ResponseEntity.ok(dashboard)
    }

    @GetMapping("/contests/{contestId}/dashboard/judge")
    @RequiresEntitlement(Entitlement.DASHBOARD_JUDGE_READ)
    fun getJudgeDashboard(
        @PathVariable contestId: UUID,
    ): ResponseEntity<JudgeDashboardResponseDTO> {
        logger.info("[GET] /v1/contests/$contestId/dashboard/judge")
        val dashboard =
            buildJudgeDashboardUseCase.execute(
                BuildJudgeDashboardUseCase.Command(contestId),
            )
        return ResponseEntity.ok(dashboard)
    }

    @GetMapping("/contests/{contestId}/dashboard/staff")
    @RequiresEntitlement(Entitlement.DASHBOARD_STAFF_READ)
    fun getStaffDashboard(
        @PathVariable contestId: UUID,
    ): ResponseEntity<StaffDashboardResponseDTO> {
        logger.info("[GET] /v1/contests/$contestId/dashboard/staff")
        val dashboard =
            buildStaffDashboardUseCase.execute(
                BuildStaffDashboardUseCase.Command(contestId),
            )
        return ResponseEntity.ok(dashboard)
    }

    @GetMapping("/contests/{contestId}/dashboard/auditor")
    @RequiresEntitlement(Entitlement.DASHBOARD_AUDITOR_READ)
    fun getAuditorDashboard(
        @PathVariable contestId: UUID,
    ): ResponseEntity<AuditorDashboardResponseDTO> {
        logger.info("[GET] /v1/contests/$contestId/dashboard/auditor")
        val dashboard =
            buildAuditorDashboardUseCase.execute(
                BuildAuditorDashboardUseCase.Command(contestId),
            )
        return ResponseEntity.ok(dashboard)
    }

    @GetMapping("/contests/{contestId}/dashboard/contestant")
    @RequiresEntitlement(Entitlement.DASHBOARD_CONTESTANT_READ)
    fun getContestantDashboard(
        @PathVariable contestId: UUID,
    ): ResponseEntity<ContestantDashboardResponseDTO> {
        logger.info("[GET] /v1/contests/$contestId/dashboard/contestant")
        val dashboard =
            buildContestantDashboardUseCase.execute(
                BuildContestantDashboardUseCase.Command(contestId),
            )
        return ResponseEntity.ok(dashboard)
    }

    @GetMapping("/contests/{contestId}/dashboard/spectator")
    fun getSpectatorDashboard(
        @PathVariable contestId: UUID,
    ): ResponseEntity<SpectatorDashboardResponseDTO> {
        logger.info("[GET] /v1/contests/$contestId/dashboard/spectator")
        val dashboard =
            buildSpectatorDashboardUseCase.execute(
                BuildSpectatorDashboardUseCase.Command(contestId),
            )
        return ResponseEntity.ok(dashboard)
    }
}

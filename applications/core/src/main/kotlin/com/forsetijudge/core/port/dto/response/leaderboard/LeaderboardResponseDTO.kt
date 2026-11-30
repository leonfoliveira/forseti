package com.forsetijudge.core.port.dto.response.leaderboard

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Leaderboard
import java.io.Serializable
import java.time.OffsetDateTime
import java.util.UUID

data class LeaderboardResponseDTO(
    val contestId: UUID,
    val contestStartAt: OffsetDateTime,
    val isFrozen: Boolean,
    val rows: List<Row>,
) : Serializable {
    data class Row(
        val overallRank: Int,
        val rank: Int?,
        val memberId: UUID,
        val memberName: String,
        val memberType: Member.Type,
        val score: Int,
        val penalty: Int,
        val latestAcceptedMinute: Int?,
        val cells: List<Cell>,
    )

    data class Cell(
        val memberId: UUID,
        val problemId: UUID,
        val isAccepted: Boolean,
        val acceptedAt: OffsetDateTime?,
        val wrongSubmissions: Int,
        val judgingSubmissions: Int,
        val penalty: Int,
    )
}

fun Leaderboard.Cell.toResponseDTO(): LeaderboardResponseDTO.Cell =
    LeaderboardResponseDTO.Cell(
        memberId = this.memberId,
        problemId = this.problemId,
        isAccepted = this.isAccepted,
        acceptedAt = this.acceptedAt,
        wrongSubmissions = this.wrongSubmissions,
        judgingSubmissions = this.judgingSubmissions,
        penalty = this.penalty,
    )

fun Leaderboard.Row.toResponseDTO(): LeaderboardResponseDTO.Row =
    LeaderboardResponseDTO.Row(
        overallRank = this.overallRank,
        rank = this.rank,
        memberId = this.memberId,
        memberName = this.memberName,
        memberType = this.memberType,
        score = this.score,
        penalty = this.penalty,
        latestAcceptedMinute = this.latestAcceptedMinute,
        cells = this.cells.map { it.toResponseDTO() },
    )

fun Leaderboard.toResponseDTO(): LeaderboardResponseDTO =
    LeaderboardResponseDTO(
        contestId = this.contestId,
        contestStartAt = this.contestStartAt,
        isFrozen = this.isFrozen,
        rows = this.rows.map { it.toResponseDTO() },
    )

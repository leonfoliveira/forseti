package com.forsetijudge.core.port.dto.response.leaderboard

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Leaderboard
import java.io.Serializable
import java.time.OffsetDateTime
import java.util.UUID

data class LeaderboardResponseDTO(
    val contestId: UUID,
    val contestStartAt: OffsetDateTime,
    val rows: List<Row>,
) : Serializable {
    data class Row(
        val memberId: UUID,
        val memberName: String,
        val memberType: Member.Type,
        val score: Int,
        val penalty: Int,
        val cells: List<Cell>,
    )

    data class Cell(
        val memberId: UUID,
        val problemId: UUID,
        val isAccepted: Boolean,
        val acceptedAt: OffsetDateTime?,
        val wrongSubmissions: Int,
        val penalty: Int,
    )
}

fun Leaderboard.toResponseDTO(): LeaderboardResponseDTO =
    LeaderboardResponseDTO(
        contestId = this.contestId,
        contestStartAt = this.contestStartAt,
        rows =
            this.rows.map { row ->
                LeaderboardResponseDTO.Row(
                    memberId = row.memberId,
                    memberName = row.memberName,
                    memberType = row.memberType,
                    score = row.score,
                    penalty = row.penalty,
                    cells =
                        row.cells.map { cell ->
                            LeaderboardResponseDTO.Cell(
                                memberId = cell.memberId,
                                problemId = cell.problemId,
                                isAccepted = cell.isAccepted,
                                acceptedAt = cell.acceptedAt,
                                wrongSubmissions = cell.wrongSubmissions,
                                penalty = cell.penalty,
                            )
                        },
                )
            },
    )

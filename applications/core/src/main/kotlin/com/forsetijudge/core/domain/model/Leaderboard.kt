package com.forsetijudge.core.domain.model

import com.forsetijudge.core.domain.entity.Member
import java.time.OffsetDateTime
import java.util.UUID

/**
 * Represents the leaderboard of a contest, which contains information about the contestants and their performance in the contest.
 *
 * @param contestId The ID of the contest.
 * @param rows A list of rows corresponding to each contestant in the contest, containing information about their performance.
 */
data class Leaderboard(
    val contestId: UUID,
    val contestStartAt: OffsetDateTime,
    val isFrozen: Boolean,
    val rows: List<Row>,
) {
    /**
     * Represents a row in the leaderboard, which corresponds to a contestant and contains information about their performance in the contest.
     *
     * @param overallRank The position of the row among all rows, including unofficial contestants. Rows with the same score, penalty and latest accepted minute share the same rank (e.g. 1, 2, 2, 4).
     * @param rank The position of the row among official contestants only, following the same tie rules as `overallRank`. This is null for unofficial contestants.
     * @param memberId The ID of the contestant.
     * @param memberName The name of the contestant.
     * @param memberType The type of the contestant, which can be either CONTESTANT or UNOFFICIAL_CONTESTANT.
     * @param score The total score of the contestant, which is typically the number of problems they have solved.
     * @param penalty The total penalty time in minutes for the contestant, which is calculated based on the time of acceptance and the number of wrong submissions for each problem.
     * @param latestAcceptedMinute The time in minutes from the contest start when the contestant last accepted a problem. This is null if the contestant has not accepted any problems.
     * @param cells A list of cells corresponding to each problem in the contest, containing information about the contestant's performance on each problem.
     */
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

    /**
     * Represents a cell in the leaderboard, which corresponds to a problem and contains information about the contestant's performance on that problem.
     *
     * @param memberId The ID of the contestant.
     * @param problemId The ID of the problem.
     * @param problemLetter The letter assigned to the problem (e.g., 'A', 'B', 'C', etc.).
     * @param problemColor The hexadecimal color representing the status of the problem for the contestant.
     * @param isAccepted Whether the problem was accepted by the contestant.
     * @param acceptedAt The time when the problem was accepted. This is only relevant if `isAccepted` is true.
     * @param wrongSubmissions The number of wrong submissions made for this problem before it was accepted.
     * @param judgingSubmissions The number of submissions that are currently being judged for this problem.
     * @param penalty The penalty time in minutes for this problem, which is calculated based on the time of acceptance and the number of wrong submissions. This is only relevant if `isAccepted` is true.
     */
    data class Cell(
        val memberId: UUID,
        val problemId: UUID,
        val problemLetter: Char,
        val problemColor: String,
        val isAccepted: Boolean,
        val acceptedAt: OffsetDateTime?,
        val wrongSubmissions: Int,
        val judgingSubmissions: Int,
        val penalty: Int,
    )
}

package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.util.SafeLogger
import java.time.Duration
import org.springframework.stereotype.Service

@Service
class LeaderboardRowBuilder(
    private val leaderboardCellBuilder: LeaderboardCellBuilder,
) {
    private val logger = SafeLogger(this::class)

    /**
     * Builds a leaderboard row for a given member based on their submissions in a contest.
     *
     * @param contest The contest in which the member participated.
     * @param member The member for whom the leaderboard row is being built.
     * @param submissions The list of submissions made by the member in the contest.
     * @return A Leaderboard.Row object containing the relevant information for the leaderboard.
     */
    fun build(
        contest: Contest,
        member: Member,
        submissions: List<Submission>,
    ): Leaderboard.Row {
        logger.info("Building leaderboard row for member with id: ${member.id} and contest id: ${contest.id}")

        val submissionsByProblem = submissions.groupBy { it.problem.id }

        val cells =
            contest.problems.map { problem ->
                leaderboardCellBuilder.build(contest, member, problem, submissionsByProblem[problem.id] ?: emptyList())
            }

        return Leaderboard.Row(
            memberId = member.id,
            memberName = member.name,
            memberType = member.type,
            score = cells.count { it.isAccepted },
            penalty = cells.sumOf { it.penalty },
            latestAcceptedMinute =
                cells
                    .filter { it.acceptedAt != null }
                    .maxOfOrNull { Duration.between(contest.startAt, it.acceptedAt).toMinutes().toInt() },
            cells = cells,
        )
    }
}

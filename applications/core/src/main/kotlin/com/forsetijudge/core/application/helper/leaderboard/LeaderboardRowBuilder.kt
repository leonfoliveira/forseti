package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import java.time.Duration

@Service
class LeaderboardRowBuilder(
    private val leaderboardCellBuilder: LeaderboardCellBuilder,
    private val problemRepository: ProblemRepository,
) {
    private val logger = SafeLogger(this::class)

    /**
     * Retrieves a leaderboard row for a given member, either from cache or by building it.
     *
     * @param contest The contest in which the member participated.
     * @param member The member for whom the leaderboard row is being built.
     * @param isFrozen A flag indicating whether the leaderboard is frozen or live.
     * @return A Leaderboard.Row object containing the relevant information for the leaderboard.
     */
    fun get(
        contest: Contest,
        member: Member,
        isFrozen: Boolean,
    ): Leaderboard.Row {
        logger.info("Getting leaderboard row for member with id: ${member.id} and contest id: ${contest.id}")

        val cells =
            problemRepository.findAllByContestId(contest.id).map { problem ->
                leaderboardCellBuilder.get(
                    contest,
                    member,
                    problem,
                    isFrozen,
                )
            }

        return make(contest, member, cells)
    }

    /**
     * Retrieves leaderboard rows for all members in a contest, either from cache or by building them.
     *
     * @param contest The contest in which the members participated.
     * @param members A list of members for whom the leaderboard rows are being built.
     * @param isFrozen A flag indicating whether the leaderboard is frozen or live.
     * @return A list of Leaderboard.Row objects containing the relevant information for the leaderboard.
     */
    fun getAll(
        contest: Contest,
        members: List<Member>,
        isFrozen: Boolean,
    ): List<Leaderboard.Row> {
        logger.info("Getting leaderboard rows for all members in contest with id: ${contest.id}")

        val problems = problemRepository.findAllByContestId(contest.id)
        val cells =
            leaderboardCellBuilder.getAll(
                contest = contest,
                pairs = members.flatMap { member -> problems.map { problem -> member to problem } },
                isFrozen = isFrozen,
            )
        val cellsByMember = cells.groupBy { it.memberId }

        return members.map { member ->
            make(
                contest = contest,
                member = member,
                cells = cellsByMember[member.id] ?: emptyList(),
            )
        }
    }

    /**
     * Builds a leaderboard row for a given member based on their submissions in a contest.
     *
     * @param contest The contest in which the member participated.
     * @param member The member for whom the leaderboard row is being built.
     * @param isFrozen A flag indicating whether the leaderboard is frozen or live.
     * @return A Leaderboard.Row object containing the relevant information for the leaderboard.
     */
    fun refresh(
        contest: Contest,
        member: Member,
        isFrozen: Boolean,
    ): Leaderboard.Row {
        logger.info("Building leaderboard row for member with id: ${member.id} and contest id: ${contest.id}")

        val cells =
            problemRepository.findAllByContestId(contest.id).map { problem ->
                leaderboardCellBuilder.refresh(
                    contest,
                    member,
                    problem,
                    isFrozen,
                )
            }

        return make(contest, member, cells)
    }

    /**
     * Builds leaderboard rows for all members in a contest.
     *
     * @param contest The contest in which the members participated.
     * @param members A list of members for whom the leaderboard rows are being built.
     * @param isFrozen A flag indicating whether the leaderboard is frozen or live.
     * @return A list of Leaderboard.Row objects containing the relevant information for the leaderboard.
     */
    fun refreshAll(
        contest: Contest,
        members: List<Member>,
        isFrozen: Boolean,
    ): List<Leaderboard.Row> {
        logger.info("Building leaderboard rows for all members in contest with id: ${contest.id}")

        val problems = problemRepository.findAllByContestId(contest.id)
        val cells =
            leaderboardCellBuilder.refreshBatch(
                contest = contest,
                pairs = members.flatMap { member -> problems.map { problem -> member to problem } },
                isFrozen = isFrozen,
            )
        val cellsByMember = cells.groupBy { it.memberId }

        return members.map { member ->
            make(
                contest = contest,
                member = member,
                cells = cellsByMember[member.id] ?: emptyList(),
            )
        }
    }

    /**
     * Builds a leaderboard row for a given member based on their cells in a contest.
     *
     * @param contest The contest in which the member participated.
     * @param member The member for whom the leaderboard row is being built.
     * @param cells The list of leaderboard cells corresponding to the member's submissions.
     * @return A Leaderboard.Row object containing the relevant information for the leaderboard.
     */
    private fun make(
        contest: Contest,
        member: Member,
        cells: List<Leaderboard.Cell>,
    ): Leaderboard.Row =
        Leaderboard.Row(
            // Ranks depend on the other rows, so they are assigned later by the LeaderboardBuilder
            overallRank = 0,
            rank = null,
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

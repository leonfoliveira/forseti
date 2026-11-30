package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.port.output.concurrency.LeaderboardBuilderLocker
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service

@Service
class LeaderboardBuilder(
    private val memberRepository: MemberRepository,
    private val leaderboardRowBuilder: LeaderboardRowBuilder,
    private val leaderboardBuilderLocker: LeaderboardBuilderLocker,
) {
    private val logger = SafeLogger(this::class)

    /**
     * Retrieves the leaderboard for a specific contest, either from cache or by building it.
     *
     * @param contest The contest for which the leaderboard is being retrieved.
     * @param isFrozen A flag indicating whether to retrieve the leaderboard in frozen state or live.
     * @return The leaderboard for the specified contest.
     */
    fun get(
        contest: Contest,
        isFrozen: Boolean,
    ): Leaderboard {
        logger.info("Retrieving leaderboard for contest with id: ${contest.id}, isFrozen: $isFrozen")

        val contestants =
            memberRepository.findAllByContestIdAndTypeIn(
                contest.id,
                setOf(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT),
            )

        val rows =
            leaderboardRowBuilder.getAll(
                contest = contest,
                members = contestants,
                isFrozen = isFrozen,
            )

        return make(contest, rows, isFrozen)
    }

    /**
     * Builds the leaderboard for a specific contest.
     *
     * @param contest the contest for which the leaderboard is being built
     * @param isFrozen a flag indicating whether to build the leaderboard in frozen state or live
     * @return the leaderboard for the contest
     */
    fun refresh(
        contest: Contest,
        isFrozen: Boolean,
    ): Leaderboard {
        logger.info("Building leaderboard for contest with id: ${contest.id}, isFrozen: $isFrozen")

        leaderboardBuilderLocker.acquire(contest.id)

        try {
            val contestants =
                memberRepository.findAllByContestIdAndTypeIn(
                    contest.id,
                    setOf(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT),
                )

            val rows =
                leaderboardRowBuilder.refreshAll(
                    contest = contest,
                    members = contestants,
                    isFrozen = isFrozen,
                )

            return make(contest, rows, isFrozen)
        } finally {
            leaderboardBuilderLocker.release(contest.id)
        }
    }

    private fun make(
        contest: Contest,
        rows: List<Leaderboard.Row>,
        isFrozen: Boolean,
    ): Leaderboard {
        val performanceComparator = buildPerformanceComparator()
        val sortedRows =
            rows.sortedWith(
                performanceComparator
                    .thenComparing(Leaderboard.Row::memberName)
                    .thenComparing(Leaderboard.Row::memberId),
            )

        val overallRanks = buildRanks(sortedRows, performanceComparator)
        val contestants = sortedRows.filter { it.memberType == Member.Type.CONTESTANT }
        val contestantRanks = contestants.map { it.memberId }.zip(buildRanks(contestants, performanceComparator)).toMap()

        return Leaderboard(
            contestId = contest.id,
            contestStartAt = contest.startAt,
            isFrozen = isFrozen,
            rows =
                sortedRows.mapIndexed { index, row ->
                    row.copy(overallRank = overallRanks[index], rank = contestantRanks[row.memberId])
                },
        )
    }

    /**
     * Builds the rank of each row using standard competition ranking: rows that are tied share the same rank
     * and the following rank skips the tied positions (e.g. 1, 2, 2, 4).
     *
     * @param sortedRows the rows already sorted by the full row order
     * @param performanceComparator the comparator that defines when two rows are tied
     * @return the rank of each row, in the same order as the given rows
     */
    private fun buildRanks(
        sortedRows: List<Leaderboard.Row>,
        performanceComparator: Comparator<Leaderboard.Row>,
    ): List<Int> {
        val ranks = mutableListOf<Int>()
        sortedRows.forEachIndexed { index, row ->
            val isTied = index > 0 && performanceComparator.compare(sortedRows[index - 1], row) == 0
            ranks.add(if (isTied) ranks[index - 1] else index + 1)
        }
        return ranks
    }

    /**
     * Builds a comparator for sorting leaderboard rows based on score, penalty, and latest accepted minute.
     * Rows that are equal under this comparator are tied.
     *
     * @return a comparator for sorting leaderboard rows by performance
     */
    private fun buildPerformanceComparator(): Comparator<Leaderboard.Row> =
        compareByDescending<Leaderboard.Row> { it.score }
            .thenBy { it.penalty }
            .thenBy { it.latestAcceptedMinute } // Rows without accepted problems come first
}

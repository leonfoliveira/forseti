package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.port.output.concurrency.LeaderboardBuilderLocker
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.SafeLogger
import java.time.Duration
import java.time.OffsetDateTime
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
            contestants
                .map {
                    leaderboardRowBuilder.get(
                        contest = contest,
                        member = it,
                        isFrozen,
                    )
                }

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
                contestants
                    .map {
                        leaderboardRowBuilder.refresh(
                            contest = contest,
                            member = it,
                            isFrozen,
                        )
                    }

            return make(contest, rows, isFrozen)
        } finally {
            leaderboardBuilderLocker.release(contest.id)
        }
    }

    private fun make(
        contest: Contest,
        rows: List<Leaderboard.Row>,
        isFrozen: Boolean,
    ): Leaderboard =
        Leaderboard(
            contestId = contest.id,
            contestStartAt = contest.startAt,
            isFrozen = isFrozen,
            rows =
                rows.sortedWith { a, b ->
                    buildRowComparator(contest.startAt).compare(a, b)
                },
        )

    /**
     * Builds a comparator for sorting leaderboard rows based on score, penalty, and last accepted time.
     *
     * @param contestStartAt the start time of the contest
     * @return a comparator for sorting leaderboard rows
     */
    private fun buildRowComparator(contestStartAt: OffsetDateTime): Comparator<Leaderboard.Row> {
        return Comparator { o1, o2 ->
            // 1. Sort by score in descending order
            if (o1.score != o2.score) {
                return@Comparator -o1.score.compareTo(o2.score)
            }

            // 2. Sort by penalty in ascending order
            if (o1.penalty != o2.penalty) {
                return@Comparator o1.penalty.compareTo(o2.penalty)
            }

            // 3. Sort by last accepted time in ascending order
            val o1LastAcceptedAt =
                o1.cells.maxOfOrNull { it.acceptedAt ?: OffsetDateTime.MIN } ?: OffsetDateTime.MIN
            val o2LastAcceptedAt =
                o2.cells.maxOfOrNull { it.acceptedAt ?: OffsetDateTime.MIN } ?: OffsetDateTime.MIN

            val o1LastAcceptedAtDiffMin = Duration.between(contestStartAt, o1LastAcceptedAt).toMinutes()
            val o2LastAcceptedAtDiffMin = Duration.between(contestStartAt, o2LastAcceptedAt).toMinutes()

            if (o1LastAcceptedAtDiffMin != o2LastAcceptedAtDiffMin) {
                return@Comparator o1LastAcceptedAtDiffMin.compareTo(o2LastAcceptedAtDiffMin)
            }

            // 4. Sort by member name in ascending order
            if (o1.memberName != o2.memberName) {
                return@Comparator o1.memberName.compareTo(o2.memberName)
            }

            // 5. Sort by member ID in ascending order
            return@Comparator o1.memberId.compareTo(o2.memberId)
        }
    }
}

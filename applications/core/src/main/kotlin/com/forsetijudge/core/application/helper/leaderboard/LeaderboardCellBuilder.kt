package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.port.output.cache.LeaderboardCellCacheStore
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.SafeLogger
import java.time.Duration
import org.springframework.stereotype.Service

@Service
class LeaderboardCellBuilder(
    private val submissionsRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val leaderboardCellCacheStore: LeaderboardCellCacheStore,
) {
    private val logger = SafeLogger(this::class)

    companion object {
        private const val WRONG_SUBMISSION_PENALTY_MINUTES = 20
    }

    /**
     * Retrieves a leaderboard cell for a given problem and member, either from cache or by building it.
     *
     * @param contest The contest in which the problem was attempted.
     * @param member The member who attempted the problem.
     * @param problem The problem for which the leaderboard cell is being retrieved.
     * @param isFrozen A flag indicating whether the leaderboard is in a frozen state or live.
     * @return A Leaderboard.Cell object containing the relevant information for the leaderboard.
     */
    fun get(
        contest: Contest,
        member: Member,
        problem: Problem,
        isFrozen: Boolean,
    ): Leaderboard.Cell {
        val cachedCell = leaderboardCellCacheStore.get(contest.id, member.id, problem.id, isFrozen)

        if (cachedCell != null) {
            logger.info("Retrieved cached leaderboard cell for member with id: ${member.id} and problem with id: ${problem.id}")
            return cachedCell
        }

        return refresh(contest, member, problem, isFrozen)
    }

    /**
     * Builds a leaderboard cell for a given problem and member.
     *
     * @param contest The contest in which the problem was attempted.
     * @param member The member who attempted the problem.
     * @param problem The problem for which the leaderboard cell is being built.
     * @param isFrozen A flag indicating whether the leaderboard is in a frozen state or live.
     * @return A Leaderboard.Cell object containing the relevant information for the leaderboard.
     */
    fun refresh(
        contest: Contest,
        member: Member,
        problem: Problem,
        isFrozen: Boolean,
    ): Leaderboard.Cell {
        logger.info("Building leaderboard cell for member with id: ${member.id} and problem with id: ${problem.id}")

        val submissions =
            if (isFrozen) {
                frozenSubmissionRepository
                    .findAllByMemberIdAndProblemId(
                        memberId = member.id,
                        problemId = problem.id,
                    ).map { it.unfreeze() }
            } else {
                submissionsRepository
                    .findAllByMemberIdAndProblemId(
                        memberId = member.id,
                        problemId = problem.id,
                    )
            }

        return make(
            contest = contest,
            member = member,
            problem = problem,
            isFrozen = isFrozen,
            submissions = submissions,
        )
    }

    /**
     * Constructs a leaderboard cell based on the provided contest, member, problem, and submissions.
     *
     * @param contest The contest in which the problem was attempted.
     * @param member The member who attempted the problem.
     * @param problem The problem for which the leaderboard cell is being constructed.
     * @param isFrozen A flag indicating whether the leaderboard is in a frozen state or live.
     * @param submissions A list of submissions made by the member for the given problem.
     * @return A Leaderboard.Cell object containing the relevant information for the leaderboard.
     */
    private fun make(
        contest: Contest,
        member: Member,
        problem: Problem,
        isFrozen: Boolean,
        submissions: List<Submission>,
    ): Leaderboard.Cell {
        val sortedSubmissions = submissions.sortedBy { it.createdAt }

        val firstAcceptedSubmission =
            sortedSubmissions
                .firstOrNull { it.answer == Submission.Answer.ACCEPTED }
        val wrongSubmissionsBeforeAccepted =
            sortedSubmissions
                .takeWhile { it.answer != Submission.Answer.ACCEPTED }
                .count { it.status != Submission.Status.JUDGING }
        val judgingSubmissions =
            sortedSubmissions
                .takeWhile { it.answer != Submission.Answer.ACCEPTED }
                .count { it.status == Submission.Status.JUDGING }

        val isAccepted = firstAcceptedSubmission != null

        // If the problem was not accepted, no penalty is counted, even if there were wrong submissions
        val acceptationPenalty =
            if (isAccepted) {
                Duration.between(contest.startAt, firstAcceptedSubmission.createdAt).toMinutes().toInt()
            } else {
                0
            }
        val wrongAnswersPenalty =
            if (isAccepted) {
                wrongSubmissionsBeforeAccepted * WRONG_SUBMISSION_PENALTY_MINUTES
            } else {
                0
            }

        val cell =
            Leaderboard.Cell(
                memberId = member.id,
                problemId = problem.id,
                problemLetter = problem.letter,
                problemColor = problem.color,
                isAccepted = isAccepted,
                acceptedAt = if (isAccepted) firstAcceptedSubmission.createdAt else null,
                wrongSubmissions = wrongSubmissionsBeforeAccepted,
                judgingSubmissions = judgingSubmissions,
                penalty = acceptationPenalty + wrongAnswersPenalty,
            )
        leaderboardCellCacheStore.cache(contest.id, cell, isFrozen)

        return cell
    }
}

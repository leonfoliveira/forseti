package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Submission
import java.time.OffsetDateTime
import java.util.UUID

/**
 * Accessor for persistence operations related to Submission entity
 */
interface SubmissionRepository : BaseRepository<Submission> {
    /**
     * Finds all submissions by contest ID.
     *
     * @param contestId The ID of the contest.
     * @return A list of submissions for the given contest ID.
     */
    fun findAllByContestId(contestId: UUID): List<Submission>

    /**
     * Finds all submissions by contest ID and member ID.
     *
     * @param contestId The ID of the contest.
     * @param memberId The ID of the member.
     * @return A list of submissions for the given contest ID and member ID.
     */
    fun findAllByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
    ): List<Submission>

    /**
     * Finds all submissions by contest ID and updated after a specific date.
     *
     * @param contestId The ID of the contest.
     * @param updatedAt The date to filter submissions updated after.
     * @return A list of submissions for the given contest ID and updated after the specified date.
     */
    fun findAllByContestAndUpdatedAtAfter(
        contestId: UUID,
        updatedAt: OffsetDateTime,
    ): List<Submission>

    /**
     * Finds all submissions by contest ID and status.
     *
     * @param contestId The ID of the contest.
     * @param status The status of the submission.
     * @return A list of submissions for the given contest ID and status.
     */
    fun findByContestIdAndStatus(
        contestId: UUID,
        status: Submission.Status,
    ): List<Submission>

    /**
     * Finds a submission by its ID and contest ID.
     *
     * @param id The ID of the submission.
     * @param contestId The ID of the contest.
     * @return The submission if found, or null if not found.
     */
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Submission?

    /**
     * Finds all submissions by member ID and problem ID.
     *
     * @param memberId The ID of the member.
     * @param problemId The ID of the problem.
     * @return A list of submissions for the given member ID and problem ID.
     */
    fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<Submission>

    /**
     * Finds all submissions by member ID and a list of problem IDs.
     *
     * @param memberId The ID of the member.
     * @param problemIds The list of problem IDs.
     * @return A list of submissions for the given member ID and problem IDs.
     */
    fun findAllByMemberIdAndProblemIdIn(
        memberId: UUID,
        problemIds: List<UUID>,
    ): List<Submission>
}

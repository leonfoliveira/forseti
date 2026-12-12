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
     * Finds a page of the submissions of a contest, newest first.
     *
     * @param contestId The ID of the contest.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The submissions of the page, newest first.
     */
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Submission>

    /**
     * Finds a page of the submissions of a member in a contest, newest first.
     *
     * @param contestId The ID of the contest.
     * @param memberId The ID of the member.
     * @param before Only items whose id is lower (older, since ids are UUIDv7) than this cursor, if not null.
     * @param limit The maximum number of items to return.
     * @return The submissions of the page, newest first.
     */
    fun findPageByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        limit: Int,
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
     * Finds all submissions of a contest that match every given filter. A null filter matches every submission.
     *
     * @param contestId The ID of the contest.
     * @param memberId Only submissions of this member, if not null.
     * @param problemId Only submissions of this problem, if not null.
     * @param status Only submissions with this status, if not null.
     * @return A list of submissions matching the filters.
     */
    fun findAllByContestIdAndFilters(
        contestId: UUID,
        memberId: UUID?,
        problemId: UUID?,
        status: Submission.Status?,
    ): List<Submission>

    /**
     * Finds all submissions by their IDs, with the contest, problem and code loaded.
     *
     * @param ids The IDs of the submissions.
     * @return A list of the submissions found.
     */
    fun findAllByIdIn(ids: Collection<UUID>): List<Submission>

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
     * Finds all submissions by pairs memberId and problemId.
     *
     * @param pairs A list of pairs containing member IDs to problem IDs.
     * @return A list of submissions for the given pairs.
     */
    fun findAllByMemberIdAndProblemIdIn(pairs: List<Pair<UUID, UUID>>): List<Submission>
}

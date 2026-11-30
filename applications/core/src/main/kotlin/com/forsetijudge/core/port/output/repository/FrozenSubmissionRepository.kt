package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.FrozenSubmission
import java.util.UUID

/**
 * Accessor for persistence operations related to FrozenSubmission entity
 */
interface FrozenSubmissionRepository {
    /**
     * Saves a frozen submission to the repository.
     *
     * @param frozenSubmission The frozen submission to be saved.
     * @return The saved frozen submission.
     */
    fun save(frozenSubmission: FrozenSubmission): FrozenSubmission

    /**
     * Saves a list of frozen submissions to the repository.
     *
     * @param frozenSubmissions The list of frozen submissions to be saved.
     * @return The list of saved frozen submissions.
     */
    fun saveAll(frozenSubmissions: List<FrozenSubmission>): List<FrozenSubmission>

    /**
     * Finds a frozen submission by its ID.
     *
     * @param id The ID of the frozen submission.
     * @return The frozen submission if found, or null if not found.
     */
    fun findById(id: UUID): FrozenSubmission?

    /**
     * Finds all frozen submissions by contest ID.
     *
     * @param contestId The ID of the contest.
     * @return A list of frozen submissions for the given contest ID.
     */
    fun findAllByContestId(contestId: UUID): List<FrozenSubmission>

    /**
     * Finds all frozen submissions by member ID and problem ID.
     *
     * @param memberId The ID of the member.
     * @param problemId The ID of the problem.
     * @return A list of frozen submissions for the given member ID and problem ID.
     */
    fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<FrozenSubmission>

    /**
     * Finds all frozen submissions by pairs memberId and problemId.
     *
     * @param pairs A list of pairs containing member IDs to problem IDs.
     * @return A list of frozen submissions for the given pairs.
     */
    fun findAllByMemberIdAndProblemIdIn(pairs: List<Pair<UUID, UUID>>): List<FrozenSubmission>
}

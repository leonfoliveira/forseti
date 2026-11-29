package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.FrozenSubmission
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import java.util.UUID

/**
 * Accessor for persistence operations related to FrozenSubmission entity
 */
interface FrozenSubmissionRepository : JpaRepository<FrozenSubmission, UUID> {
    @Query(
        """SELECT f FROM FrozenSubmission f WHERE f.id = ?1 AND f.deletedAt IS NULL""",
    )
    fun findByIdNullable(id: UUID): FrozenSubmission?

    @Query(
        """SELECT f FROM FrozenSubmission f WHERE f.problem.contest.id = ?1 AND f.deletedAt IS NULL""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "code"])
    fun findAllByContestId(contestId: UUID): List<FrozenSubmission>

    @Query(
        """SELECT f FROM FrozenSubmission f WHERE f.member.id = ?1 AND f.problem.id = ?2 AND f.deletedAt IS NULL""",
    )
    fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<FrozenSubmission>
}

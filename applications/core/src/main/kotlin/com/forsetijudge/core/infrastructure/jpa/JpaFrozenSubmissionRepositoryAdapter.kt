package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import jakarta.persistence.EntityManager
import java.util.UUID
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository

interface JpaFrozenSubmissionRepository : JpaRepository<FrozenSubmission, UUID> {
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

@Repository
class JpaFrozenSubmissionRepositoryAdapter(
    private val jpaFrozenSubmissionRepository: JpaFrozenSubmissionRepository,
    private val entityManager: EntityManager,
) : FrozenSubmissionRepository {
    override fun save(frozenSubmission: FrozenSubmission): FrozenSubmission = jpaFrozenSubmissionRepository.saveAndFlush(frozenSubmission)

    override fun saveAll(frozenSubmissions: List<FrozenSubmission>): List<FrozenSubmission> =
        jpaFrozenSubmissionRepository.saveAllAndFlush(frozenSubmissions)

    override fun findById(id: UUID): FrozenSubmission? = jpaFrozenSubmissionRepository.findByIdNullable(id)

    override fun findAllByContestId(contestId: UUID): List<FrozenSubmission> = jpaFrozenSubmissionRepository.findAllByContestId(contestId)

    override fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<FrozenSubmission> = jpaFrozenSubmissionRepository.findAllByMemberIdAndProblemId(memberId, problemId)

    override fun findAllByMemberIdAndProblemIdIn(pairs: List<Pair<UUID, UUID>>): List<FrozenSubmission> {
        if (pairs.isEmpty()) return emptyList()

        val cb = entityManager.criteriaBuilder
        val query = cb.createQuery(FrozenSubmission::class.java)
        val root = query.from(FrozenSubmission::class.java)

        val predicates =
            pairs.map { (memberId, problemId) ->
                cb.and(
                    cb.equal(root.get<Member>("member").get<UUID>("id"), memberId),
                    cb.equal(root.get<Problem>("problem").get<UUID>("id"), problemId),
                )
            }

        query.select(root).where(cb.or(*predicates.toTypedArray()))

        return entityManager.createQuery(query).resultList
    }
}

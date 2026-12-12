package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import jakarta.persistence.EntityManager
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

interface JpaFrozenSubmissionRepository : JpaRepository<FrozenSubmission, UUID> {
    @Query(
        """SELECT f FROM FrozenSubmission f WHERE f.id = ?1 AND f.deletedAt IS NULL""",
    )
    fun findByIdNullable(id: UUID): FrozenSubmission?

    @Query(
        """SELECT f FROM FrozenSubmission f WHERE f.contest.id = :contestId AND f.deletedAt IS NULL
            AND (:before IS NULL OR f.id < :before) ORDER BY f.id DESC""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "problem.description", "code"])
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<FrozenSubmission>

    @Query(
        """SELECT f FROM FrozenSubmission f WHERE f.member.id = ?1 AND f.problem.id = ?2 AND f.deletedAt IS NULL""",
    )
    fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<FrozenSubmission>

    @Query(
        """SELECT f FROM FrozenSubmission f WHERE f.member.id IN ?1 AND f.problem.id IN ?2 AND f.deletedAt IS NULL""",
    )
    fun findAllByMemberIdInAndProblemIdIn(
        memberIds: Collection<UUID>,
        problemIds: Collection<UUID>,
    ): List<FrozenSubmission>
}

@Repository
class JpaFrozenSubmissionRepositoryAdapter(
    private val jpaFrozenSubmissionRepository: JpaFrozenSubmissionRepository,
    private val entityManager: EntityManager,
) : FrozenSubmissionRepository {
    @Transactional
    override fun save(frozenSubmission: FrozenSubmission): FrozenSubmission = saveAll(listOf(frozenSubmission)).first()

    /**
     * Upserts the frozen submissions. Existing rows are loaded in bulk so that merge() does not need one SELECT per
     * entity, and rows that do not exist yet are persisted directly.
     */
    @Transactional
    override fun saveAll(frozenSubmissions: List<FrozenSubmission>): List<FrozenSubmission> {
        if (frozenSubmissions.isEmpty()) return emptyList()
        val existingIds =
            frozenSubmissions
                .map { it.id }
                .chunked(FIND_EXISTING_CHUNK_SIZE)
                .flatMap { jpaFrozenSubmissionRepository.findAllById(it) }
                .map { it.id }
                .toSet()
        val saved =
            frozenSubmissions.map {
                if (it.id in existingIds) {
                    entityManager.merge(it)
                } else {
                    entityManager.persist(it)
                    it
                }
            }
        entityManager.flush()
        return saved
    }

    override fun findById(id: UUID): FrozenSubmission? = jpaFrozenSubmissionRepository.findByIdNullable(id)

    override fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<FrozenSubmission> = jpaFrozenSubmissionRepository.findPageByContestId(contestId, before, PageRequest.of(0, limit))

    override fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<FrozenSubmission> = jpaFrozenSubmissionRepository.findAllByMemberIdAndProblemId(memberId, problemId)

    override fun findAllByMemberIdAndProblemIdIn(pairs: List<Pair<UUID, UUID>>): List<FrozenSubmission> {
        if (pairs.isEmpty()) return emptyList()
        val requestedPairs = pairs.toSet()
        val problemIds = pairs.map { it.second }.distinct()
        return pairs
            .map { it.first }
            .distinct()
            .chunked(FIND_EXISTING_CHUNK_SIZE)
            .flatMap { jpaFrozenSubmissionRepository.findAllByMemberIdInAndProblemIdIn(it, problemIds) }
            .filter { (it.member.id to it.problem.id) in requestedPairs }
    }

    private companion object {
        const val FIND_EXISTING_CHUNK_SIZE = 1000
    }
}

package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import jakarta.persistence.EntityManager
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.time.OffsetDateTime
import java.util.UUID

interface JpaSubmissionRepository : JpaBaseRepository<Submission> {
    @Query("SELECT s FROM Submission s WHERE s.problem.contest.id = ?1 AND deletedAt IS NULL")
    @EntityGraph(attributePaths = ["member", "problem", "code"])
    fun findAllByContestId(contestId: UUID): List<Submission>

    @Query(
        """SELECT s FROM Submission s WHERE s.problem.contest.id = ?1 AND s.member.id = ?2 AND deletedAt IS NULL""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "code"])
    fun findAllByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
    ): List<Submission>

    @Query(
        """SELECT s FROM Submission s WHERE s.problem.contest.id = :contestId AND s.updatedAt > :updatedAt AND deletedAt IS NULL""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "code"])
    fun findAllByContestAndUpdatedAtAfter(
        contestId: UUID,
        updatedAt: OffsetDateTime,
    ): List<Submission>

    @Query(
        """SELECT s FROM Submission s WHERE s.problem.contest.id = :contestId AND s.status = :status AND deletedAt IS NULL""",
    )
    fun findByContestIdAndStatus(
        contestId: UUID,
        status: Submission.Status,
    ): List<Submission>

    @Query("SELECT s FROM Submission s WHERE s.id = ?1 AND s.problem.contest.id = ?2 AND deletedAt IS NULL")
    @EntityGraph(attributePaths = ["member", "problem", "code"])
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Submission?

    @Query("SELECT s FROM Submission s WHERE s.member.id = ?1 AND s.problem.id = ?2 AND deletedAt IS NULL")
    fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<Submission>
}

@Repository
class JpaSubmissionRepositoryAdapter(
    private val jpaSubmissionRepository: JpaSubmissionRepository,
    private val entityManager: EntityManager,
) : JpaBaseRepositoryAdapter<Submission>(jpaSubmissionRepository),
    SubmissionRepository {
    override fun findAllByContestId(contestId: UUID): List<Submission> = jpaSubmissionRepository.findAllByContestId(contestId)

    override fun findAllByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
    ): List<Submission> = jpaSubmissionRepository.findAllByContestIdAndMemberId(contestId, memberId)

    override fun findAllByContestAndUpdatedAtAfter(
        contestId: UUID,
        updatedAt: OffsetDateTime,
    ): List<Submission> = jpaSubmissionRepository.findAllByContestAndUpdatedAtAfter(contestId, updatedAt)

    override fun findByContestIdAndStatus(
        contestId: UUID,
        status: Submission.Status,
    ): List<Submission> = jpaSubmissionRepository.findByContestIdAndStatus(contestId, status)

    override fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Submission? = jpaSubmissionRepository.findByIdAndContestId(id, contestId)

    override fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<Submission> = jpaSubmissionRepository.findAllByMemberIdAndProblemId(memberId, problemId)

    override fun findAllByMemberIdAndProblemIdIn(pairs: List<Pair<UUID, UUID>>): List<Submission> {
        if (pairs.isEmpty()) return emptyList()

        val cb = entityManager.criteriaBuilder
        val query = cb.createQuery(Submission::class.java)
        val root = query.from(Submission::class.java)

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

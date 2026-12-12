package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.time.OffsetDateTime
import java.util.UUID

interface JpaSubmissionRepository : JpaBaseRepository<Submission> {
    @Query("SELECT s FROM Submission s WHERE s.id = ?1 AND s.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "member", "problem", "problem.description", "code"])
    override fun findByIdNullable(id: UUID): Submission?

    @Query("SELECT s FROM Submission s WHERE s.contest.id = ?1 AND deletedAt IS NULL")
    @EntityGraph(attributePaths = ["member", "problem", "problem.description", "code"])
    fun findAllByContestId(contestId: UUID): List<Submission>

    @Query(
        """SELECT s FROM Submission s WHERE s.contest.id = :contestId AND s.deletedAt IS NULL
            AND (:before IS NULL OR s.id < :before) ORDER BY s.id DESC""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "problem.description", "code"])
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<Submission>

    @Query(
        """SELECT s FROM Submission s WHERE s.contest.id = :contestId AND s.member.id = :memberId AND s.deletedAt IS NULL
            AND (:before IS NULL OR s.id < :before) ORDER BY s.id DESC""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "problem.description", "code"])
    fun findPageByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<Submission>

    @Query(
        """SELECT s FROM Submission s WHERE s.contest.id = :contestId AND s.updatedAt > :updatedAt AND deletedAt IS NULL""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "problem.description", "code"])
    fun findAllByContestAndUpdatedAtAfter(
        contestId: UUID,
        updatedAt: OffsetDateTime,
    ): List<Submission>

    @Query(
        """SELECT s FROM Submission s WHERE s.contest.id = :contestId AND s.status = :status AND deletedAt IS NULL""",
    )
    fun findByContestIdAndStatus(
        contestId: UUID,
        status: Submission.Status,
    ): List<Submission>

    @Query(
        """SELECT s FROM Submission s WHERE s.contest.id = :contestId AND s.deletedAt IS NULL
            AND (:memberId IS NULL OR s.member.id = :memberId)
            AND (:problemId IS NULL OR s.problem.id = :problemId)
            AND (:status IS NULL OR s.status = :status)""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "problem.description", "code"])
    fun findAllByContestIdAndFilters(
        contestId: UUID,
        memberId: UUID?,
        problemId: UUID?,
        status: Submission.Status?,
    ): List<Submission>

    @Query("SELECT s FROM Submission s WHERE s.id IN ?1 AND s.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "problem", "problem.testCases", "problem.checker", "code"])
    fun findAllByIdIn(ids: Collection<UUID>): List<Submission>

    @Query("SELECT s FROM Submission s WHERE s.id = ?1 AND s.contest.id = ?2 AND deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "member", "problem", "problem.description", "code"])
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Submission?

    @Query("SELECT s FROM Submission s WHERE s.member.id = ?1 AND s.problem.id = ?2 AND deletedAt IS NULL")
    fun findAllByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): List<Submission>

    @Query("SELECT s FROM Submission s WHERE s.member.id IN ?1 AND s.problem.id IN ?2 AND deletedAt IS NULL")
    fun findAllByMemberIdInAndProblemIdIn(
        memberIds: Collection<UUID>,
        problemIds: Collection<UUID>,
    ): List<Submission>
}

@Repository
class JpaSubmissionRepositoryAdapter(
    private val jpaSubmissionRepository: JpaSubmissionRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Submission>(jpaSubmissionRepository, dateTimeUtil),
    SubmissionRepository {
    override fun findAllByContestId(contestId: UUID): List<Submission> = jpaSubmissionRepository.findAllByContestId(contestId)

    override fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Submission> = jpaSubmissionRepository.findPageByContestId(contestId, before, PageRequest.of(0, limit))

    override fun findPageByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Submission> = jpaSubmissionRepository.findPageByContestIdAndMemberId(contestId, memberId, before, PageRequest.of(0, limit))

    override fun findAllByContestAndUpdatedAtAfter(
        contestId: UUID,
        updatedAt: OffsetDateTime,
    ): List<Submission> = jpaSubmissionRepository.findAllByContestAndUpdatedAtAfter(contestId, updatedAt)

    override fun findByContestIdAndStatus(
        contestId: UUID,
        status: Submission.Status,
    ): List<Submission> = jpaSubmissionRepository.findByContestIdAndStatus(contestId, status)

    override fun findAllByContestIdAndFilters(
        contestId: UUID,
        memberId: UUID?,
        problemId: UUID?,
        status: Submission.Status?,
    ): List<Submission> = jpaSubmissionRepository.findAllByContestIdAndFilters(contestId, memberId, problemId, status)

    override fun findAllByIdIn(ids: Collection<UUID>): List<Submission> =
        ids.distinct().chunked(IDS_CHUNK_SIZE).flatMap { jpaSubmissionRepository.findAllByIdIn(it) }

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
        val requestedPairs = pairs.toSet()
        val problemIds = pairs.map { it.second }.distinct()
        return pairs
            .map { it.first }
            .distinct()
            .chunked(MEMBER_IDS_CHUNK_SIZE)
            .flatMap { jpaSubmissionRepository.findAllByMemberIdInAndProblemIdIn(it, problemIds) }
            .filter { (it.member.id to it.problem.id) in requestedPairs }
    }

    private companion object {
        const val MEMBER_IDS_CHUNK_SIZE = 1000
        const val IDS_CHUNK_SIZE = 1000
    }
}

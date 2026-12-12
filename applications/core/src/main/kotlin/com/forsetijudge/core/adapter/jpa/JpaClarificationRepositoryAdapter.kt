package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Clarification
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaClarificationRepository : JpaBaseRepository<Clarification> {
    @Query("SELECT c FROM Clarification c WHERE c.id = ?1 AND c.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "problem", "problem.description", "member", "answer.member"])
    override fun findByIdNullable(id: UUID): Clarification?

    @Query("SELECT c FROM Clarification c WHERE c.id = ?1 AND c.contest.id = ?2 AND deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "problem", "problem.description", "member", "answer.member"])
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Clarification?

    @Query(
        """SELECT c FROM Clarification c WHERE c.contest.id = :contestId AND c.deletedAt IS NULL
            AND (:before IS NULL OR c.id < :before) ORDER BY c.id DESC""",
    )
    @EntityGraph(attributePaths = ["contest", "problem", "problem.description", "member", "answer.member"])
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<Clarification>

    @Query(
        """SELECT c FROM Clarification c WHERE c.contest.id = :contestId AND (c.member.id = :memberId OR c.isPublic) AND c.deletedAt IS NULL
            AND (:before IS NULL OR c.id < :before) ORDER BY c.id DESC""",
    )
    @EntityGraph(attributePaths = ["contest", "problem", "problem.description", "member", "answer.member"])
    fun findPageByContestIdAndMemberIdOrIsPublic(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<Clarification>

    @Query(
        """SELECT c FROM Clarification c WHERE c.contest.id = :contestId AND c.isPublic AND c.deletedAt IS NULL
            AND (:before IS NULL OR c.id < :before) ORDER BY c.id DESC""",
    )
    @EntityGraph(attributePaths = ["contest", "problem", "problem.description", "member", "answer.member"])
    fun findPageByContestIdAndIsPublic(
        contestId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<Clarification>
}

@Repository
class JpaClarificationRepositoryAdapter(
    private val jpaClarificationRepository: JpaClarificationRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Clarification>(jpaClarificationRepository, dateTimeUtil),
    ClarificationRepository {
    override fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Clarification? = jpaClarificationRepository.findByIdAndContestId(id, contestId)

    override fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Clarification> = jpaClarificationRepository.findPageByContestId(contestId, before, PageRequest.of(0, limit))

    override fun findPageByContestIdAndMemberIdOrIsPublic(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Clarification> =
        jpaClarificationRepository.findPageByContestIdAndMemberIdOrIsPublic(contestId, memberId, before, PageRequest.of(0, limit))

    override fun findPageByContestIdAndIsPublic(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Clarification> = jpaClarificationRepository.findPageByContestIdAndIsPublic(contestId, before, PageRequest.of(0, limit))
}

package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Clarification
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.util.DateTimeUtil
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

    @Query("SELECT c FROM Clarification c WHERE c.contest.id = ?1 AND deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "problem", "problem.description", "member", "answer.member"])
    fun findAllByContestId(contestId: UUID): List<Clarification>

    @Query("SELECT c FROM Clarification c WHERE c.contest.id = ?1 AND (c.member.id = ?2 OR c.isPublic) AND deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "problem", "problem.description", "member", "answer.member"])
    fun findAllByContestIdAndMemberIdOrIsPublic(
        contestId: UUID,
        memberId: UUID,
    ): List<Clarification>

    @Query("SELECT c FROM Clarification c WHERE c.contest.id = ?1 AND c.isPublic AND deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "problem", "problem.description", "member", "answer.member"])
    fun findAllByContestIdAndIsPublic(contestId: UUID): List<Clarification>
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

    override fun findAllByContestId(contestId: UUID): List<Clarification> = jpaClarificationRepository.findAllByContestId(contestId)

    override fun findAllByContestIdAndMemberIdOrIsPublic(
        contestId: UUID,
        memberId: UUID,
    ): List<Clarification> = jpaClarificationRepository.findAllByContestIdAndMemberIdOrIsPublic(contestId, memberId)

    override fun findAllByContestIdAndIsPublic(contestId: UUID): List<Clarification> =
        jpaClarificationRepository.findAllByContestIdAndIsPublic(contestId)
}

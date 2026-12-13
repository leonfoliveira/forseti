package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Balloon
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaBalloonRepository : JpaBaseRepository<Balloon> {
    @Query("SELECT b FROM Balloon b WHERE b.id = ?1 AND b.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "member", "problem", "submission"])
    override fun findByIdNullable(id: UUID): Balloon?

    @Query("SELECT b FROM Balloon b WHERE b.id = :id AND b.contest.id = :contestId AND b.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["member", "problem", "submission"])
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Balloon?

    @Query(
        """SELECT COUNT(b) > 0 FROM Balloon b WHERE b.member.id = :memberId AND b.problem.id = :problemId
            AND b.deletedAt IS NULL""",
    )
    fun existsByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): Boolean

    @Query(
        """SELECT b FROM Balloon b WHERE b.contest.id = :contestId AND b.deletedAt IS NULL
            AND (:before IS NULL OR b.id < :before) ORDER BY b.id DESC""",
    )
    @EntityGraph(attributePaths = ["member", "problem", "submission"])
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<Balloon>
}

@Repository
class JpaBalloonRepositoryAdapter(
    private val jpaBalloonRepository: JpaBalloonRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Balloon>(jpaBalloonRepository, dateTimeUtil),
    BalloonRepository {
    override fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Balloon? = jpaBalloonRepository.findByIdAndContestId(id, contestId)

    override fun existsByMemberIdAndProblemId(
        memberId: UUID,
        problemId: UUID,
    ): Boolean = jpaBalloonRepository.existsByMemberIdAndProblemId(memberId, problemId)

    override fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Balloon> = jpaBalloonRepository.findPageByContestId(contestId, before, PageRequest.of(0, limit))
}

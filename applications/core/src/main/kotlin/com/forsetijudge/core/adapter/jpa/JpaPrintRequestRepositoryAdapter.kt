package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaPrintRequestRepository : JpaBaseRepository<PrintRequest> {
    @Query("SELECT pr FROM PrintRequest pr WHERE pr.id = ?1 AND pr.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["member", "attachment"])
    override fun findByIdNullable(id: UUID): PrintRequest?

    @Query("SELECT pr FROM PrintRequest pr WHERE pr.id = :id AND pr.contest.id = :contestId AND pr.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["member", "attachment"])
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): PrintRequest?

    @Query(
        """SELECT pr FROM PrintRequest pr WHERE pr.contest.id = :contestId AND pr.deletedAt IS NULL
            AND (:before IS NULL OR pr.id < :before) ORDER BY pr.id DESC""",
    )
    @EntityGraph(attributePaths = ["member", "attachment"])
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<PrintRequest>

    @Query(
        """SELECT pr FROM PrintRequest pr WHERE pr.contest.id = :contestId AND pr.member.id = :memberId AND pr.deletedAt IS NULL
            AND (:before IS NULL OR pr.id < :before) ORDER BY pr.id DESC""",
    )
    @EntityGraph(attributePaths = ["member", "attachment"])
    fun findPageByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<PrintRequest>
}

@Repository
class JpaPrintRequestRepositoryAdapter(
    private val jpaPrintRequestRepository: JpaPrintRequestRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<PrintRequest>(jpaPrintRequestRepository, dateTimeUtil),
    PrintRequestRepository {
    override fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): PrintRequest? = jpaPrintRequestRepository.findByIdAndContestId(id, contestId)

    override fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<PrintRequest> = jpaPrintRequestRepository.findPageByContestId(contestId, before, PageRequest.of(0, limit))

    override fun findPageByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
        before: UUID?,
        limit: Int,
    ): List<PrintRequest> = jpaPrintRequestRepository.findPageByContestIdAndMemberId(contestId, memberId, before, PageRequest.of(0, limit))
}

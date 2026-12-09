package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.util.DateTimeUtil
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

    @Query("SELECT pr FROM PrintRequest pr WHERE pr.contest.id = :contestId AND pr.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["member", "attachment"])
    fun findAllByContestId(contestId: UUID): List<PrintRequest>

    @Query("SELECT pr FROM PrintRequest pr WHERE pr.contest.id = :contestId AND pr.member.id = :memberId AND pr.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["member", "attachment"])
    fun findAllByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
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

    override fun findAllByContestId(contestId: UUID): List<PrintRequest> = jpaPrintRequestRepository.findAllByContestId(contestId)

    override fun findAllByContestIdAndMemberId(
        contestId: UUID,
        memberId: UUID,
    ): List<PrintRequest> = jpaPrintRequestRepository.findAllByContestIdAndMemberId(contestId, memberId)
}

package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaProblemRepository : JpaBaseRepository<Problem> {
    @Query("SELECT p FROM Problem p WHERE p.id = ?1 AND p.contest.id = ?2 AND p.deletedAt IS NULL")
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Problem?
}

@Repository
class JpaProblemRepositoryAdapter(
    private val jpaProblemRepository: JpaProblemRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Problem>(jpaProblemRepository, dateTimeUtil),
    ProblemRepository {
    override fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Problem? = jpaProblemRepository.findByIdAndContestId(id, contestId)
}

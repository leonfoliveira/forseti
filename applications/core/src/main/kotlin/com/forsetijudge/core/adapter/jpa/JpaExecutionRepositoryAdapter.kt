package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaExecutionRepository : JpaBaseRepository<Execution> {
    @Query("SELECT e FROM Execution e WHERE e.submission.id = ?1 AND e.deletedAt IS NULL ORDER BY e.createdAt ASC")
    @EntityGraph(attributePaths = ["output"])
    fun findAllBySubmissionId(submissionId: UUID): List<Execution>

    @Query("SELECT e FROM Execution e WHERE e.submission.id IN ?1 AND e.deletedAt IS NULL ORDER BY e.createdAt ASC")
    @EntityGraph(attributePaths = ["output"])
    fun findAllBySubmissionIdIn(submissionIds: Collection<UUID>): List<Execution>
}

@Repository
class JpaExecutionRepositoryAdapter(
    private val jpaExecutionRepository: JpaExecutionRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Execution>(jpaExecutionRepository, dateTimeUtil),
    ExecutionRepository {
    override fun findAllBySubmissionId(submissionId: UUID): List<Execution> = jpaExecutionRepository.findAllBySubmissionId(submissionId)

    /**
     * Queries in chunks to keep the IN list bounded, then restores the creation order across chunks.
     */
    override fun findAllBySubmissionIdIn(submissionIds: Collection<UUID>): List<Execution> {
        if (submissionIds.isEmpty()) return emptyList()
        return submissionIds
            .distinct()
            .chunked(SUBMISSION_IDS_CHUNK_SIZE)
            .flatMap { jpaExecutionRepository.findAllBySubmissionIdIn(it) }
            .sortedBy { it.createdAt }
    }

    private companion object {
        const val SUBMISSION_IDS_CHUNK_SIZE = 1000
    }
}

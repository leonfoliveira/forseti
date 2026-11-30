package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import java.util.UUID
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository

interface JpaAttachmentRepository : JpaBaseRepository<Attachment> {
    @Query("SELECT a FROM Attachment a WHERE a.id = :id AND a.contest.id = :contestId AND a.deletedAt IS NULL")
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Attachment?
}

@Repository
class JpaAttachmentRepositoryAdapter(
    private val jpaAttachmentRepository: JpaAttachmentRepository,
) : JpaBaseRepositoryAdapter<Attachment>(jpaAttachmentRepository),
    AttachmentRepository {
    override fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Attachment? = jpaAttachmentRepository.findByIdAndContestId(id, contestId)
}

package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaAttachmentRepository : JpaBaseRepository<Attachment> {
    @Query("SELECT a FROM Attachment a WHERE a.id = :id AND a.contest.id = :contestId AND a.deletedAt IS NULL")
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Attachment?

    @Query("SELECT a FROM Attachment a WHERE a.id IN :ids AND a.contest.id = :contestId AND a.deletedAt IS NULL")
    fun findAllByIdInAndContestId(
        ids: Collection<UUID>,
        contestId: UUID,
    ): List<Attachment>
}

@Repository
class JpaAttachmentRepositoryAdapter(
    private val jpaAttachmentRepository: JpaAttachmentRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Attachment>(jpaAttachmentRepository, dateTimeUtil),
    AttachmentRepository {
    override fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Attachment? = jpaAttachmentRepository.findByIdAndContestId(id, contestId)

    override fun findAllByIdInAndContestId(
        ids: Collection<UUID>,
        contestId: UUID,
    ): List<Attachment> = jpaAttachmentRepository.findAllByIdInAndContestId(ids, contestId)
}

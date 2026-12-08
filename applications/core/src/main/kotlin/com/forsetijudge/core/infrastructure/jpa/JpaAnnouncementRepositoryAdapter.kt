package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Announcement
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaAnnouncementRepository : JpaBaseRepository<Announcement> {
    @Query("SELECT a FROM Announcement a WHERE a.id = ?1 AND a.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "member"])
    override fun findByIdNullable(id: UUID): Announcement?
}

@Repository
class JpaAnnouncementRepositoryAdapter(
    jpaAnnouncementRepository: JpaAnnouncementRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Announcement>(jpaAnnouncementRepository, dateTimeUtil),
    AnnouncementRepository

package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Announcement
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import org.springframework.stereotype.Repository

interface JpaAnnouncementRepository : JpaBaseRepository<Announcement>

@Repository
class JpaAnnouncementRepositoryAdapter(
    jpaAnnouncementRepository: JpaAnnouncementRepository,
) : JpaBaseRepositoryAdapter<Announcement>(jpaAnnouncementRepository),
    AnnouncementRepository

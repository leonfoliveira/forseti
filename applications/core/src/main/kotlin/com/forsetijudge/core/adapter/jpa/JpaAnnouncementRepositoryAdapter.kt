package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Announcement
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaAnnouncementRepository : JpaBaseRepository<Announcement> {
    @Query("SELECT a FROM Announcement a WHERE a.id = ?1 AND a.deletedAt IS NULL")
    @EntityGraph(attributePaths = ["contest", "member"])
    override fun findByIdNullable(id: UUID): Announcement?

    @Query(
        """SELECT a FROM Announcement a WHERE a.contest.id = :contestId AND a.deletedAt IS NULL
            AND (:before IS NULL OR a.id < :before) ORDER BY a.id DESC""",
    )
    @EntityGraph(attributePaths = ["member"])
    fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        pageable: Pageable,
    ): List<Announcement>
}

@Repository
class JpaAnnouncementRepositoryAdapter(
    private val jpaAnnouncementRepository: JpaAnnouncementRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Announcement>(jpaAnnouncementRepository, dateTimeUtil),
    AnnouncementRepository {
    override fun findPageByContestId(
        contestId: UUID,
        before: UUID?,
        limit: Int,
    ): List<Announcement> = jpaAnnouncementRepository.findPageByContestId(contestId, before, PageRequest.of(0, limit))
}

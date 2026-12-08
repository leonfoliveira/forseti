package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaContestRepository : JpaBaseRepository<Contest> {
    @Query("SELECT c FROM Contest c WHERE c.slug = ?1 AND c.deletedAt IS NULL")
    fun findBySlug(slug: String): Contest?

    @Query("SELECT (COUNT(c) > 0) FROM Contest c WHERE c.slug = ?1 AND c.deletedAt IS NULL")
    fun existsBySlug(slug: String): Boolean

    @Query("SELECT (COUNT(c) > 0) FROM Contest c WHERE c.slug = ?1 AND c.id <> ?2 AND c.deletedAt IS NULL")
    fun existsBySlugAndIdNot(
        slug: String,
        id: UUID,
    ): Boolean

    @Query("SELECT c FROM Contest c WHERE c.deletedAt IS NULL ORDER BY c.createdAt")
    fun findAllOrdersByCreatedAt(): List<Contest>
}

@Repository
class JpaContestRepositoryAdapter(
    private val jpaContestRepository: JpaContestRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Contest>(jpaContestRepository, dateTimeUtil),
    ContestRepository {
    override fun findBySlug(slug: String): Contest? = jpaContestRepository.findBySlug(slug)

    override fun existsBySlug(slug: String): Boolean = jpaContestRepository.existsBySlug(slug)

    override fun existsBySlugAndIdNot(
        slug: String,
        id: UUID,
    ): Boolean = jpaContestRepository.existsBySlugAndIdNot(slug, id)

    override fun findAllOrdersByCreatedAt(): List<Contest> = jpaContestRepository.findAllOrdersByCreatedAt()
}

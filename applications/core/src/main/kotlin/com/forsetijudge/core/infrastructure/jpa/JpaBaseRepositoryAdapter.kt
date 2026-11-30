package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.BaseEntity
import com.forsetijudge.core.port.output.repository.BaseRepository
import java.time.OffsetDateTime
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.NoRepositoryBean

@NoRepositoryBean
interface JpaBaseRepository<TBaseEntity : BaseEntity> : JpaRepository<TBaseEntity, UUID> {
    @Query(
        """SELECT e FROM #{#entityName} e WHERE e.id = ?1 AND e.deletedAt IS NULL""",
    )
    fun findByIdNullable(id: UUID): TBaseEntity?
}

open class JpaBaseRepositoryAdapter<TBaseEntity : BaseEntity>(
    private val jpaBaseRepository: JpaBaseRepository<TBaseEntity>,
) : BaseRepository<TBaseEntity> {
    override fun save(entity: TBaseEntity): TBaseEntity = jpaBaseRepository.saveAndFlush(entity)

    override fun saveAll(entities: List<TBaseEntity>): List<TBaseEntity> = jpaBaseRepository.saveAllAndFlush(entities)

    override fun delete(entity: TBaseEntity) {
        entity.deletedAt = OffsetDateTime.now()
        jpaBaseRepository.saveAndFlush(entity)
    }

    override fun deleteAll(entities: List<TBaseEntity>) {
        entities.forEach { it.deletedAt = OffsetDateTime.now() }
        jpaBaseRepository.saveAllAndFlush(entities)
    }

    override fun findById(id: UUID): TBaseEntity? = jpaBaseRepository.findByIdNullable(id)
}

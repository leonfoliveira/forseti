package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.BaseEntity
import com.forsetijudge.core.port.output.repository.BaseRepository
import jakarta.persistence.EntityManager
import jakarta.persistence.PersistenceContext
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.NoRepositoryBean
import org.springframework.transaction.annotation.Transactional
import java.time.OffsetDateTime
import java.util.UUID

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
    @PersistenceContext
    private lateinit var entityManager: EntityManager

    @Transactional
    override fun save(entity: TBaseEntity): TBaseEntity = saveAll(listOf(entity)).first()

    /**
     * New entities are persisted directly, since merge() would issue a SELECT before every INSERT because ids are
     * assigned on construction. Existing entities are merged.
     */
    @Transactional
    override fun saveAll(entities: List<TBaseEntity>): List<TBaseEntity> {
        val saved =
            entities.map {
                if (it.isNew) {
                    entityManager.persist(it)
                    it
                } else {
                    entityManager.merge(it)
                }
            }
        entityManager.flush()
        return saved
    }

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

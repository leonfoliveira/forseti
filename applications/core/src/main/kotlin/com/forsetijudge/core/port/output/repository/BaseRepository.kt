package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.BaseEntity
import java.util.UUID

/**
 * Base repository interface for all entities extending BaseEntity
 */
interface BaseRepository<E : BaseEntity> {
    /**
     * Saves the given entity to the database.
     *
     * @param entity The entity to be saved.
     * @return The saved entity.
     */
    fun save(entity: E): E

    /**
     * Saves a list of entities to the database.
     *
     * @param entities The list of entities to be saved.
     * @return The list of saved entities.
     */
    fun saveAll(entities: List<E>): List<E>

    /**
     * Deletes the given entity from the database.
     *
     * @param entity The entity to be deleted.
     */
    fun delete(entity: E)

    /**
     * Deletes a list of entities from the database.
     *
     * @param entities The list of entities to be deleted.
     */
    fun deleteAll(entities: List<E>)

    /**
     * Finds an entity by its ID.
     *
     * @param id The ID of the entity.
     * @return The entity if found, or null if not found.
     */
    fun findById(id: UUID): E?
}

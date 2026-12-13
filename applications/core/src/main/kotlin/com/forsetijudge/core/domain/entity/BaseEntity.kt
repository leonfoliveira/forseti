package com.forsetijudge.core.domain.entity

import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.util.IdGenerator
import jakarta.persistence.Column
import jakarta.persistence.EntityListeners
import jakarta.persistence.Id
import jakarta.persistence.MappedSuperclass
import jakarta.persistence.PostLoad
import jakarta.persistence.PostPersist
import jakarta.persistence.Transient
import jakarta.persistence.Version
import org.hibernate.envers.Audited
import org.springframework.data.annotation.CreatedDate
import org.springframework.data.annotation.LastModifiedDate
import java.time.OffsetDateTime
import java.util.UUID

@MappedSuperclass
@EntityListeners(BaseEntityListener::class)
@Audited(withModifiedFlag = true)
open class BaseEntity(
    @Id
    open val id: UUID = IdGenerator.getUUID(),
    @CreatedDate
    @Column(name = "created_at", nullable = false)
    @Audited(withModifiedFlag = false)
    open val createdAt: OffsetDateTime = OffsetDateTime.now(),
    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    @Audited(withModifiedFlag = false)
    open var updatedAt: OffsetDateTime = OffsetDateTime.now(),
    @Column(name = "deleted_at")
    open var deletedAt: OffsetDateTime? = null,
    @Version
    @Audited(withModifiedFlag = false)
    @Column(name = "version", nullable = false)
    open var version: Long = 1L,
) {
    /**
     * Ids are assigned on construction, so Spring Data cannot tell new entities apart from existing ones and would
     * call merge(), which issues a SELECT before every INSERT. This flag lets the repository call persist() instead.
     */
    @Transient
    open var isNew: Boolean = true
        protected set

    @PostLoad
    @PostPersist
    protected open fun markNotNew() {
        isNew = false
    }

    /**
     * Refuses a change made from an outdated copy of this entity, so it never overwrites changes made since. A change
     * made concurrently from the same version is refused by JPA when it commits.
     *
     * @param expected The version of the copy the change was made from.
     * @throws ConflictException If the entity changed since that version.
     */
    fun requireVersion(expected: Long) {
        if (expected != version) {
            throw ConflictException("The data was changed by someone else. Reload it and try again")
        }
    }
}

package com.forsetijudge.core.domain.entity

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
}

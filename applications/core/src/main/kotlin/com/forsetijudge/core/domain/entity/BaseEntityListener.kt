package com.forsetijudge.core.domain.entity

import com.forsetijudge.core.util.DateTimeUtil
import jakarta.persistence.PreUpdate

/**
 * Refreshes [BaseEntity.updatedAt] whenever a changed entity is flushed, so queries by update time (such as the
 * submissions synchronized when a contest is unfrozen) see every change.
 *
 * Hibernate builds it through Spring's bean container, which injects [DateTimeUtil].
 */
class BaseEntityListener(
    private val dateTimeUtil: DateTimeUtil,
) {
    @PreUpdate
    fun refreshUpdatedAt(entity: BaseEntity) {
        entity.updatedAt = dateTimeUtil.now()
    }
}

package com.forsetijudge.core.api.http.dto.request.common

/**
 * Body of an action that changes an entity without other data: the version of the entity the action was made from,
 * so an action on an outdated copy is refused with a conflict.
 */
data class VersionRequestBodyDTO(
    val version: Long,
)

package com.forsetijudge.core.domain.exception

/**
 * Internal server exception class for handling unexpected server errors
 */
open class InternalServerException(
    message: String,
) : RuntimeException(message)

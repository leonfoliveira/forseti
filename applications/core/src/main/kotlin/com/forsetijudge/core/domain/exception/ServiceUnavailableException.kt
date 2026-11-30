package com.forsetijudge.core.domain.exception

/**
 * Internal server exception class for handling unexpected server errors
 */
class ServiceUnavailableException(
    message: String = "ServiceUnavailable",
) : InternalServerException(message)

package com.forsetijudge.core.util

import org.springframework.stereotype.Component
import java.time.Clock
import java.time.OffsetDateTime

/**
 * The single source of the current time for application, API and infrastructure code.
 *
 * It is the only component that receives the [Clock] bean: inject it instead of calling
 * `OffsetDateTime.now()`, so tests can control time with a fixed or offset clock. Domain
 * entities do not read the clock either; they receive the current time as a parameter.
 */
@Component
class DateTimeUtil(
    private val clock: Clock,
) {
    /**
     * @return The current date-time, in the clock's time zone.
     */
    fun now(): OffsetDateTime = OffsetDateTime.now(clock)
}

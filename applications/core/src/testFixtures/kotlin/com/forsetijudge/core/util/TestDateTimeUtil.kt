package com.forsetijudge.core.util

import java.time.Clock
import java.time.OffsetDateTime

/**
 * Builds [DateTimeUtil] instances for tests that construct components manually.
 */
object TestDateTimeUtil {
    /**
     * @return A [DateTimeUtil] on the system clock, for tests whose fixtures are relative to the real time.
     */
    fun system(): DateTimeUtil = DateTimeUtil(Clock.systemDefaultZone())

    /**
     * @return A [DateTimeUtil] whose current time is always [now].
     */
    fun fixed(now: OffsetDateTime): DateTimeUtil = DateTimeUtil(Clock.fixed(now.toInstant(), now.offset))
}

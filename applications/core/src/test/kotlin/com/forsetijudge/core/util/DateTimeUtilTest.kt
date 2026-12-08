package com.forsetijudge.core.util

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.time.Clock
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset

class DateTimeUtilTest {
    @Test
    fun `returns the current time of the clock`() {
        val instant = Instant.parse("2026-01-02T03:04:05Z")
        val dateTimeUtil = DateTimeUtil(Clock.fixed(instant, ZoneOffset.ofHours(-3)))

        assertEquals(OffsetDateTime.parse("2026-01-02T00:04:05-03:00"), dateTimeUtil.now())
    }
}

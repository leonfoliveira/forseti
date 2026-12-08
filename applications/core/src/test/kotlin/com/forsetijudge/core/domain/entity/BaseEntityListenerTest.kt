package com.forsetijudge.core.domain.entity

import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.time.OffsetDateTime

class BaseEntityListenerTest {
    @Test
    fun `refreshes updatedAt with the current time before an update`() {
        val now = OffsetDateTime.parse("2026-01-01T10:00:00Z")
        val submission = MockEntityFactory.submission(createdAt = now.minusDays(1))
        submission.updatedAt = now.minusDays(1)

        BaseEntityListener(TestDateTimeUtil.fixed(now)).refreshUpdatedAt(submission)

        assertEquals(now, submission.updatedAt)
        assertEquals(now.minusDays(1), submission.createdAt)
    }
}

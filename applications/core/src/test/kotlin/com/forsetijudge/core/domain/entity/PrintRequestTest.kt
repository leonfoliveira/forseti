package com.forsetijudge.core.domain.entity

import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertNotNull
import org.junit.jupiter.api.assertNull
import org.mockito.Mockito.mockStatic
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class PrintRequestTest {
    private val now = OffsetDateTime.now()

    @Test
    fun `should create a print request with valid parameters`() {
        mockStatic(OffsetDateTime::class.java).use { mockedStatic ->
            mockedStatic.whenever(OffsetDateTime::now).thenReturn(now)

            val contest = MockEntityFactory.contest()
            val member = MockEntityFactory.member(contest = contest)
            val attachment =
                MockEntityFactory.attachment(contest = contest, member = member, context = Attachment.Context.SUBMISSION_CODE)

            val printRequest =
                PrintRequest(
                    contest = contest,
                    member = member,
                    attachment = attachment,
                    status = PrintRequest.Status.COMPLETED,
                )

            assertNotNull(printRequest.id)
            assertEquals(now, printRequest.createdAt)
            assertEquals(now, printRequest.updatedAt)
            assertNull(printRequest.deletedAt)
            assertEquals(1L, printRequest.version)
            assertEquals(contest, printRequest.contest)
            assertEquals(member, printRequest.member)
            assertEquals(attachment, printRequest.attachment)
            assertEquals(PrintRequest.Status.COMPLETED, printRequest.status)
        }
    }
}

package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.factory.MockEntityFactory
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class JpaAttachmentRepositoryAdapterTest(
    private val adapter: JpaAttachmentRepositoryAdapter,
) : JpaAdapterTest() {
    @Test
    fun `findByIdAndContestId returns the attachment only within its contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val attachment = adapter.save(MockEntityFactory.attachment(contest = contest, member = member))
        val deleted = adapter.save(MockEntityFactory.attachment(contest = contest, member = member)).also { adapter.delete(it) }

        assertEquals(attachment.id, adapter.findByIdAndContestId(attachment.id, contest.id)?.id)
        assertNull(adapter.findByIdAndContestId(attachment.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestId(deleted.id, contest.id))
    }
}

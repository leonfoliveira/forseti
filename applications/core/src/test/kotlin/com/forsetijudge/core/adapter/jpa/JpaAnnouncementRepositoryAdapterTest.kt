package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.time.OffsetDateTime

class JpaAnnouncementRepositoryAdapterTest(
    private val adapter: JpaAnnouncementRepositoryAdapter,
) : JpaAdapterTest() {
    @Test
    fun `findAllByContestId returns the contest announcements ordered by creation without deleted ones`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val now = OffsetDateTime.now()
        val second = adapter.save(MockEntityFactory.announcement(contest = contest, member = member, createdAt = now.plusSeconds(1)))
        val first = adapter.save(MockEntityFactory.announcement(contest = contest, member = member, createdAt = now))
        adapter.save(MockEntityFactory.announcement(contest = contest, member = member)).also { adapter.delete(it) }
        val otherContest = persistContest()
        adapter.save(MockEntityFactory.announcement(contest = otherContest, member = persistMember(otherContest)))

        val announcements = adapter.findAllByContestId(contest.id)

        assertEquals(listOf(first.id, second.id), announcements.map { it.id })
        assertEquals(member.id, announcements.first().member.id)
    }
}

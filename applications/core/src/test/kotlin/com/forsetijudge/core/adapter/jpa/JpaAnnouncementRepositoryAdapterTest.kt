package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class JpaAnnouncementRepositoryAdapterTest(
    private val adapter: JpaAnnouncementRepositoryAdapter,
) : JpaAdapterTest() {
    @Test
    fun `findPageByContestId returns the contest announcements newest first without deleted ones`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val announcements = (1..3).map { adapter.save(MockEntityFactory.announcement(contest = contest, member = member)) }
        adapter.save(MockEntityFactory.announcement(contest = contest, member = member)).also { adapter.delete(it) }
        val otherContest = persistContest()
        adapter.save(MockEntityFactory.announcement(contest = otherContest, member = persistMember(otherContest)))

        val page = adapter.findPageByContestId(contest.id, null, 50)

        assertEquals(announcements.map { it.id }.sortedByDescending { it.toString() }, page.map { it.id })
        assertEquals(member.id, page.first().member.id)
    }

    @Test
    fun `findPageByContestId returns at most limit announcements older than the cursor`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val ids =
            (1..5)
                .map { adapter.save(MockEntityFactory.announcement(contest = contest, member = member)).id }
                .sortedByDescending { it.toString() }

        val firstPage = adapter.findPageByContestId(contest.id, null, 2)
        val secondPage = adapter.findPageByContestId(contest.id, firstPage.last().id, 2)
        val lastPage = adapter.findPageByContestId(contest.id, secondPage.last().id, 2)

        assertEquals(ids.subList(0, 2), firstPage.map { it.id })
        assertEquals(ids.subList(2, 4), secondPage.map { it.id })
        assertEquals(ids.subList(4, 5), lastPage.map { it.id })
    }
}

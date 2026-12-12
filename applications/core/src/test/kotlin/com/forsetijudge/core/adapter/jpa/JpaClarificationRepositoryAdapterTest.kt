package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Clarification
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.util.UUID

class JpaClarificationRepositoryAdapterTest(
    private val adapter: JpaClarificationRepositoryAdapter,
) : JpaAdapterTest() {
    private fun clarification(
        contest: Contest,
        member: Member,
        isPublic: Boolean = false,
    ): Clarification {
        val admin = persistMember(contest, Member.Type.ADMIN)
        val problem = persistProblem(contest, admin)
        return adapter.save(
            MockEntityFactory.clarification(
                contest = contest,
                problem = problem,
                questionMember = member,
                answer = Clarification.Answer(member = admin, text = "Sample answer"),
                isPublic = isPublic,
            ),
        )
    }

    @Test
    fun `findByIdAndContestId returns the clarification with its relations only within its contest`() {
        val contest = persistContest()
        val clarification = clarification(contest, persistMember(contest))
        val deleted = clarification(contest, persistMember(contest)).also { adapter.delete(it) }

        val found = adapter.findByIdAndContestId(clarification.id, contest.id)

        assertNotNull(found)
        assertEquals(clarification.id, found!!.id)
        assertEquals(clarification.member.id, found.member.id)
        assertEquals(clarification.answer!!.member.id, found.answer!!.member.id)
        assertNull(adapter.findByIdAndContestId(clarification.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestId(deleted.id, contest.id))
    }

    @Test
    fun `findPageByContestId returns the active clarifications of the contest newest first`() {
        val contest = persistContest()
        val first = clarification(contest, persistMember(contest))
        val second = clarification(contest, persistMember(contest), isPublic = true)
        val otherContest = persistContest()
        clarification(otherContest, persistMember(otherContest))
        clarification(contest, persistMember(contest)).also { adapter.delete(it) }

        val ids = adapter.findPageByContestId(contest.id, null, 50).map { it.id }

        assertEquals(listOf(first.id, second.id).sortedByDescending { it.toString() }, ids)
    }

    @Test
    fun `findPageByContestIdAndMemberIdOrIsPublic returns member and public clarifications`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val own = clarification(contest, member)
        val otherPublic = clarification(contest, persistMember(contest), isPublic = true)
        clarification(contest, persistMember(contest))

        val ids = adapter.findPageByContestIdAndMemberIdOrIsPublic(contest.id, member.id, null, 50).map { it.id }

        assertEquals(setOf(own.id, otherPublic.id), ids.toSet())
    }

    @Test
    fun `findPageByContestIdAndIsPublic returns only public clarifications before the cursor`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val public = clarification(contest, member, isPublic = true)
        clarification(contest, member)
        clarification(contest, member, isPublic = true).also { adapter.delete(it) }

        val ids = adapter.findPageByContestIdAndIsPublic(contest.id, null, 50).map { it.id }

        assertEquals(listOf(public.id), ids)
        assertEquals(emptyList<UUID>(), adapter.findPageByContestIdAndIsPublic(contest.id, public.id, 50))
    }
}

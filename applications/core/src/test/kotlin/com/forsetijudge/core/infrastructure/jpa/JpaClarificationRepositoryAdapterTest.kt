package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Clarification
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.factory.MockEntityFactory
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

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
    fun `findAllByContestId returns the active clarifications of the contest`() {
        val contest = persistContest()
        val first = clarification(contest, persistMember(contest))
        val second = clarification(contest, persistMember(contest), isPublic = true)
        val otherContest = persistContest()
        clarification(otherContest, persistMember(otherContest))
        clarification(contest, persistMember(contest)).also { adapter.delete(it) }

        val ids = adapter.findAllByContestId(contest.id).map { it.id }

        assertEquals(setOf(first.id, second.id), ids.toSet())
    }

    @Test
    fun `findAllByContestIdAndMemberIdOrIsPublic returns member and public clarifications`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val own = clarification(contest, member)
        val otherPublic = clarification(contest, persistMember(contest), isPublic = true)
        clarification(contest, persistMember(contest))

        val ids = adapter.findAllByContestIdAndMemberIdOrIsPublic(contest.id, member.id).map { it.id }

        assertEquals(setOf(own.id, otherPublic.id), ids.toSet())
    }

    @Test
    fun `findAllByContestIdAndIsPublic returns only public clarifications`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val public = clarification(contest, member, isPublic = true)
        clarification(contest, member)
        clarification(contest, member, isPublic = true).also { adapter.delete(it) }

        val ids = adapter.findAllByContestIdAndIsPublic(contest.id).map { it.id }

        assertEquals(listOf(public.id), ids)
    }
}

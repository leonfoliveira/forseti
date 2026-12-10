package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.UUID

class JpaMemberRepositoryAdapterTest(
    private val adapter: JpaMemberRepositoryAdapter,
    private val contestAdapter: JpaContestRepositoryAdapter,
) : JpaAdapterTest() {
    @Test
    fun `findAllByContestId returns the contest members ordered by creation without ROOT or deleted ones`() {
        val contest = persistContest()
        val first = persistMember(contest)
        val second = persistMember(contest, Member.Type.JUDGE)
        persistMember(contest).also { adapter.delete(it) }
        persistMember(null, Member.Type.ROOT)
        persistMember(persistContest())

        assertEquals(listOf(first.id, second.id), adapter.findAllByContestId(contest.id).map { it.id })
    }

    @Test
    fun `findByIdAndContestIdOrRoot does not treat members of deleted contests as ROOT`() {
        val deletedContest = persistContest()
        val orphan = persistMember(deletedContest)
        contestAdapter.delete(deletedContest)
        val contest = persistContest()

        assertNull(adapter.findByIdAndContestIdOrRoot(orphan.id, contest.id))
    }

    @Test
    fun `findByLoginAndContestIdOrRoot does not treat members of deleted contests as ROOT`() {
        val deletedContest = persistContest()
        val orphan = persistMember(deletedContest)
        contestAdapter.delete(deletedContest)
        val contest = persistContest()
        val member = adapter.save(MockEntityFactory.member(contest = contest, login = orphan.login))

        assertEquals(member.id, adapter.findByLoginAndContestIdOrRoot(orphan.login, contest.id)?.id)
        assertNull(adapter.findByLoginAndContestIdOrRoot(orphan.login, persistContest().id))
    }

    @Test
    fun `allows reusing the login of a deleted member in the same contest`() {
        val contest = persistContest()
        val deleted = persistMember(contest).also { adapter.delete(it) }

        val member = adapter.save(MockEntityFactory.member(contest = contest, login = deleted.login))

        assertEquals(member.id, adapter.findByLoginAndContestIdOrRoot(deleted.login, contest.id)?.id)
    }

    @Test
    fun `findByIdAndContestId returns the member only within its contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val root = persistMember(null, Member.Type.ROOT)
        val deleted = persistMember(contest).also { adapter.delete(it) }

        assertEquals(member.id, adapter.findByIdAndContestId(member.id, contest.id)?.id)
        assertNull(adapter.findByIdAndContestId(member.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestId(root.id, contest.id))
        assertNull(adapter.findByIdAndContestId(deleted.id, contest.id))
    }

    @Test
    fun `findByIdAndContestIdOrRoot returns contest members and ROOT`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val root = persistMember(null, Member.Type.ROOT)
        val deleted = persistMember(contest).also { adapter.delete(it) }

        assertEquals(member.id, adapter.findByIdAndContestIdOrRoot(member.id, contest.id)?.id)
        assertEquals(root.id, adapter.findByIdAndContestIdOrRoot(root.id, contest.id)?.id)
        assertNull(adapter.findByIdAndContestIdOrRoot(member.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestIdOrRoot(deleted.id, contest.id))
    }

    @Test
    fun `findRootByLogin returns only ROOT members`() {
        val contest = persistContest()
        val root = persistMember(null, Member.Type.ROOT)
        val contestMember = persistMember(contest)
        val nonRootWithoutContest = persistMember(null, Member.Type.ADMIN)
        val deleted = persistMember(null, Member.Type.ROOT).also { adapter.delete(it) }

        assertEquals(root.id, adapter.findRootByLogin(root.login)?.id)
        assertNull(adapter.findRootByLogin(contestMember.login))
        assertNull(adapter.findRootByLogin(nonRootWithoutContest.login))
        assertNull(adapter.findRootByLogin(deleted.login))
        assertNull(adapter.findRootByLogin(uniqueName()))
    }

    @Test
    fun `findByLoginAndContestIdOrRoot returns contest members and ROOT`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val root = persistMember(null, Member.Type.ROOT)
        val otherContestMember = persistMember(persistContest())
        val deleted = persistMember(contest).also { adapter.delete(it) }

        assertEquals(member.id, adapter.findByLoginAndContestIdOrRoot(member.login, contest.id)?.id)
        assertEquals(root.id, adapter.findByLoginAndContestIdOrRoot(root.login, contest.id)?.id)
        assertNull(adapter.findByLoginAndContestIdOrRoot(otherContestMember.login, contest.id))
        assertNull(adapter.findByLoginAndContestIdOrRoot(deleted.login, contest.id))
    }

    @Test
    fun `findAllByContestIdAndTypeIn returns active members of the given types`() {
        val contest = persistContest()
        val contestant = persistMember(contest, Member.Type.CONTESTANT)
        val judge = persistMember(contest, Member.Type.JUDGE)
        persistMember(contest, Member.Type.STAFF)
        persistMember(persistContest(), Member.Type.CONTESTANT)
        adapter.delete(adapter.save(MockEntityFactory.member(contest = contest, login = uniqueName())))

        val members = adapter.findAllByContestIdAndTypeIn(contest.id, setOf(Member.Type.CONTESTANT, Member.Type.JUDGE))

        assertEquals(setOf(contestant.id, judge.id), members.map { it.id }.toSet())
    }

    @Test
    fun `findAllByContestIdOrRoot returns active contest members and ROOT`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val root = persistMember(null, Member.Type.ROOT)
        val otherContestMember = persistMember(persistContest())
        val deleted = persistMember(contest).also { adapter.delete(it) }
        val deletedRoot = persistMember(null, Member.Type.ROOT).also { adapter.delete(it) }
        val deletedContest = persistContest()
        val orphan = persistMember(deletedContest)
        contestAdapter.delete(deletedContest)

        val ids = adapter.findAllByContestIdOrRoot(contest.id).map { it.id }.toSet()

        // The database is shared between tests, so only the members created here are checked.
        assertTrue(ids.containsAll(setOf(member.id, root.id)))
        assertTrue(ids.none { it in setOf(otherContestMember.id, deleted.id, deletedRoot.id, orphan.id) })
    }
}

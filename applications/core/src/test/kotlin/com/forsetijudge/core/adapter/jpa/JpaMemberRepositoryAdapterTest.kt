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
    fun `findAllByContestId returns the contest members ordered by creation without global or deleted ones`() {
        val contest = persistContest()
        val first = persistMember(contest)
        val second = persistMember(contest, Member.Type.JUDGE)
        persistMember(contest).also { adapter.delete(it) }
        persistMember(null, Member.Type.ROOT)
        persistMember(persistContest())

        assertEquals(listOf(first.id, second.id), adapter.findAllByContestId(contest.id).map { it.id })
    }

    @Test
    fun `findByIdAndContestIdOrContestIsNull does not treat members of deleted contests as global members`() {
        val deletedContest = persistContest()
        val orphan = persistMember(deletedContest)
        contestAdapter.delete(deletedContest)
        val contest = persistContest()

        assertNull(adapter.findByIdAndContestIdOrContestIsNull(orphan.id, contest.id))
    }

    @Test
    fun `findByLoginAndContestIdOrContestIsNull does not treat members of deleted contests as global members`() {
        val deletedContest = persistContest()
        val orphan = persistMember(deletedContest)
        contestAdapter.delete(deletedContest)
        val contest = persistContest()
        val member = adapter.save(MockEntityFactory.member(contest = contest, login = orphan.login))

        assertEquals(member.id, adapter.findByLoginAndContestIdOrContestIsNull(orphan.login, contest.id)?.id)
        assertNull(adapter.findByLoginAndContestIdOrContestIsNull(orphan.login, persistContest().id))
    }

    @Test
    fun `allows reusing the login of a deleted member in the same contest`() {
        val contest = persistContest()
        val deleted = persistMember(contest).also { adapter.delete(it) }

        val member = adapter.save(MockEntityFactory.member(contest = contest, login = deleted.login))

        assertEquals(member.id, adapter.findByLoginAndContestIdOrContestIsNull(deleted.login, contest.id)?.id)
    }

    @Test
    fun `findByIdAndContestId returns the member only within its contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val global = persistMember(null, Member.Type.ADMIN)
        val deleted = persistMember(contest).also { adapter.delete(it) }

        assertEquals(member.id, adapter.findByIdAndContestId(member.id, contest.id)?.id)
        assertNull(adapter.findByIdAndContestId(member.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestId(global.id, contest.id))
        assertNull(adapter.findByIdAndContestId(deleted.id, contest.id))
    }

    @Test
    fun `findByIdAndContestIdOrContestIsNull returns contest members and global members`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val global = persistMember(null, Member.Type.ADMIN)
        val deleted = persistMember(contest).also { adapter.delete(it) }

        assertEquals(member.id, adapter.findByIdAndContestIdOrContestIsNull(member.id, contest.id)?.id)
        assertEquals(global.id, adapter.findByIdAndContestIdOrContestIsNull(global.id, contest.id)?.id)
        assertNull(adapter.findByIdAndContestIdOrContestIsNull(member.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestIdOrContestIsNull(deleted.id, contest.id))
    }

    @Test
    fun `findByLoginAndContestIsNull returns only global members`() {
        val contest = persistContest()
        val global = persistMember(null, Member.Type.ADMIN)
        val contestMember = persistMember(contest)
        val deleted = persistMember(null, Member.Type.ADMIN).also { adapter.delete(it) }

        assertEquals(global.id, adapter.findByLoginAndContestIsNull(global.login)?.id)
        assertNull(adapter.findByLoginAndContestIsNull(contestMember.login))
        assertNull(adapter.findByLoginAndContestIsNull(deleted.login))
        assertNull(adapter.findByLoginAndContestIsNull(uniqueName()))
    }

    @Test
    fun `findByLoginAndContestIdOrContestIsNull returns contest members and global members`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val global = persistMember(null, Member.Type.ADMIN)
        val otherContestMember = persistMember(persistContest())
        val deleted = persistMember(contest).also { adapter.delete(it) }

        assertEquals(member.id, adapter.findByLoginAndContestIdOrContestIsNull(member.login, contest.id)?.id)
        assertEquals(global.id, adapter.findByLoginAndContestIdOrContestIsNull(global.login, contest.id)?.id)
        assertNull(adapter.findByLoginAndContestIdOrContestIsNull(otherContestMember.login, contest.id))
        assertNull(adapter.findByLoginAndContestIdOrContestIsNull(deleted.login, contest.id))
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
    fun `findAllByContestIdOrContestIsNull returns active contest members and global members`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val global = persistMember(null, Member.Type.ROOT)
        val otherContestMember = persistMember(persistContest())
        val deleted = persistMember(contest).also { adapter.delete(it) }
        val deletedGlobal = persistMember(null, Member.Type.ADMIN).also { adapter.delete(it) }
        val deletedContest = persistContest()
        val orphan = persistMember(deletedContest)
        contestAdapter.delete(deletedContest)

        val ids = adapter.findAllByContestIdOrContestIsNull(contest.id).map { it.id }.toSet()

        // The database is shared between tests, so only the members created here are checked.
        assertTrue(ids.containsAll(setOf(member.id, global.id)))
        assertTrue(ids.none { it in setOf(otherContestMember.id, deleted.id, deletedGlobal.id, orphan.id) })
    }
}

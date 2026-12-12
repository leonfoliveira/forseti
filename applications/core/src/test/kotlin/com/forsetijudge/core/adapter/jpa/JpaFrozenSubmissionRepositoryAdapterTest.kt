package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.entity.freeze
import jakarta.persistence.EntityManagerFactory
import org.hibernate.SessionFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.UUID

class JpaFrozenSubmissionRepositoryAdapterTest(
    private val adapter: JpaFrozenSubmissionRepositoryAdapter,
    private val entityManagerFactory: EntityManagerFactory,
) : JpaAdapterTest() {
    private fun frozenSubmission(
        member: Member,
        problem: Problem,
    ): FrozenSubmission = persistSubmission(member, problem).freeze()

    @Test
    fun `save persists the frozen submission`() {
        val contest = persistContest()
        val frozen = frozenSubmission(persistMember(contest), persistProblem(contest))

        val saved = adapter.save(frozen)

        assertEquals(frozen.id, adapter.findById(saved.id)?.id)
    }

    @Test
    fun `saveAll persists all frozen submissions`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)

        val saved = adapter.saveAll(listOf(frozenSubmission(member, problem), frozenSubmission(member, problem)))

        saved.forEach { assertEquals(it.id, adapter.findById(it.id)?.id) }
    }

    @Test
    fun `saveAll updates existing frozen submissions and inserts new ones`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val existing = adapter.save(frozenSubmission(member, problem))
        existing.status = Submission.Status.JUDGING
        val created = frozenSubmission(member, problem)

        adapter.saveAll(listOf(existing, created))

        assertEquals(Submission.Status.JUDGING, adapter.findById(existing.id)?.status)
        assertEquals(created.id, adapter.findById(created.id)?.id)
    }

    @Test
    fun `saveAll does not load each frozen submission before inserting it`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val frozenSubmissions = (1..20).map { frozenSubmission(member, problem) }
        val statistics = entityManagerFactory.unwrap(SessionFactory::class.java).statistics
        statistics.isStatisticsEnabled = true
        statistics.clear()

        adapter.saveAll(frozenSubmissions)

        assertEquals(0L, statistics.entityLoadCount)
        assertEquals(1L, statistics.queryExecutionCount)
    }

    @Test
    fun `findById returns the frozen submission`() {
        val contest = persistContest()
        val frozen = adapter.save(frozenSubmission(persistMember(contest), persistProblem(contest)))

        assertEquals(frozen.id, adapter.findById(frozen.id)?.id)
        assertNull(adapter.findById(UUID.randomUUID()))
    }

    @Test
    fun `findPageByContestId returns the frozen submissions of the contest newest first`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val first = adapter.save(frozenSubmission(member, problem))
        val second = adapter.save(frozenSubmission(persistMember(contest), problem))
        val otherContest = persistContest()
        adapter.save(frozenSubmission(persistMember(otherContest), persistProblem(otherContest)))

        val found = adapter.findPageByContestId(contest.id, null, 50)

        assertEquals(listOf(first.id, second.id).sortedByDescending { it.toString() }, found.map { it.id })
        found.forEach { assertEquals(problem.id, it.problem.id) }
    }

    @Test
    fun `findAllByMemberIdAndProblemId returns the frozen submissions of the member for the problem`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val match = adapter.save(frozenSubmission(member, problem))
        adapter.save(frozenSubmission(member, persistProblem(contest, letter = 'B')))
        adapter.save(frozenSubmission(persistMember(contest), problem))

        val ids = adapter.findAllByMemberIdAndProblemId(member.id, problem.id).map { it.id }

        assertEquals(listOf(match.id), ids)
    }

    @Test
    fun `findAllByMemberIdAndProblemIdIn returns the frozen submissions matching any pair`() {
        val contest = persistContest()
        val memberA = persistMember(contest)
        val memberB = persistMember(contest)
        val problemA = persistProblem(contest)
        val problemB = persistProblem(contest, letter = 'B')
        val aa = adapter.save(frozenSubmission(memberA, problemA))
        val bb = adapter.save(frozenSubmission(memberB, problemB))
        adapter.save(frozenSubmission(memberA, problemB))
        adapter.save(frozenSubmission(memberB, problemA))

        val ids = adapter.findAllByMemberIdAndProblemIdIn(listOf(memberA.id to problemA.id, memberB.id to problemB.id)).map { it.id }

        assertEquals(setOf(aa.id, bb.id), ids.toSet())
        assertTrue(adapter.findAllByMemberIdAndProblemIdIn(emptyList()).isEmpty())
    }
}

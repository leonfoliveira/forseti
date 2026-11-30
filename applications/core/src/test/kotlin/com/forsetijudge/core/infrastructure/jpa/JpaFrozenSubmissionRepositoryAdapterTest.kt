package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.FrozenSubmission
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.freeze
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.UUID

class JpaFrozenSubmissionRepositoryAdapterTest(
    private val adapter: JpaFrozenSubmissionRepositoryAdapter,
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
    fun `findById returns the frozen submission`() {
        val contest = persistContest()
        val frozen = adapter.save(frozenSubmission(persistMember(contest), persistProblem(contest)))

        assertEquals(frozen.id, adapter.findById(frozen.id)?.id)
        assertNull(adapter.findById(UUID.randomUUID()))
    }

    @Test
    fun `findAllByContestId returns the frozen submissions of the contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val first = adapter.save(frozenSubmission(member, problem))
        val second = adapter.save(frozenSubmission(persistMember(contest), problem))
        val otherContest = persistContest()
        adapter.save(frozenSubmission(persistMember(otherContest), persistProblem(otherContest)))

        val found = adapter.findAllByContestId(contest.id)

        assertEquals(setOf(first.id, second.id), found.map { it.id }.toSet())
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

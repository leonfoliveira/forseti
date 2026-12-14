package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Balloon
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.dao.DataIntegrityViolationException
import java.util.UUID

class JpaBalloonRepositoryAdapterTest(
    private val adapter: JpaBalloonRepositoryAdapter,
) : JpaAdapterTest() {
    private fun balloon(
        contest: Contest,
        member: Member = persistMember(contest),
        problem: Problem = persistProblem(contest),
    ): Balloon {
        val submission = persistSubmission(member, problem)
        return adapter.save(MockEntityFactory.balloon(contest = contest, member = member, problem = problem, submission = submission))
    }

    @Test
    fun `save refuses a second active balloon for the same member and problem`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        balloon(contest, member, problem)

        assertThrows<DataIntegrityViolationException> {
            balloon(contest, member, problem)
        }
    }

    @Test
    fun `save rejects a problem from another contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val otherProblem = persistProblem(persistContest())

        assertThrows<DataIntegrityViolationException> {
            adapter.save(
                MockEntityFactory.balloon(
                    contest = contest,
                    member = member,
                    problem = otherProblem,
                    submission = persistSubmission(member, persistProblem(contest)),
                ),
            )
        }
    }

    @Test
    fun `findByIdAndContestId returns the balloon with its relations only within its contest`() {
        val contest = persistContest()
        val balloon = balloon(contest)
        val deleted = balloon(contest).also { adapter.delete(it) }

        val found = adapter.findByIdAndContestId(balloon.id, contest.id)

        assertNotNull(found)
        assertEquals(balloon.member.id, found!!.member.id)
        assertEquals(balloon.problem.id, found.problem.id)
        assertEquals(balloon.submission.id, found.submission.id)
        assertNull(adapter.findByIdAndContestId(balloon.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestId(deleted.id, contest.id))
    }

    @Test
    fun `existsByMemberIdAndProblemId checks only active balloons`() {
        val contest = persistContest()
        val balloon = balloon(contest)
        val deleted = balloon(contest).also { adapter.delete(it) }

        assertTrue(adapter.existsByMemberIdAndProblemId(balloon.member.id, balloon.problem.id))
        assertFalse(adapter.existsByMemberIdAndProblemId(balloon.member.id, deleted.problem.id))
        assertFalse(adapter.existsByMemberIdAndProblemId(deleted.member.id, deleted.problem.id))
    }

    @Test
    fun `findPageByContestId returns the active balloons of the contest newest first`() {
        val contest = persistContest()
        val first = balloon(contest)
        val second = balloon(contest)
        balloon(persistContest())
        balloon(contest).also { adapter.delete(it) }

        val ids = adapter.findPageByContestId(contest.id, null, 50).map { it.id }

        assertEquals(listOf(first.id, second.id).sortedByDescending { it.toString() }, ids)
    }
}

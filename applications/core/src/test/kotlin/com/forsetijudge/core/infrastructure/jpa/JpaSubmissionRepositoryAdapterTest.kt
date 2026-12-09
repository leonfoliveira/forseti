package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.dao.DataIntegrityViolationException
import java.time.OffsetDateTime
import java.util.UUID

class JpaSubmissionRepositoryAdapterTest(
    private val adapter: JpaSubmissionRepositoryAdapter,
) : JpaAdapterTest() {
    @Test
    fun `save stores the contest and rejects a member from another contest`() {
        val contest = persistContest()
        val problem = persistProblem(contest)
        val saved = persistSubmission(persistMember(contest), problem)

        assertEquals(contest.id, adapter.findByIdAndContestId(saved.id, contest.id)!!.contest.id)
        assertThrows<DataIntegrityViolationException> {
            adapter.save(MockEntityFactory.submission(member = persistMember(persistContest()), problem = problem))
        }
    }

    @Test
    fun `findAllByContestId returns the active submissions of the contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val first = persistSubmission(member, problem)
        val second = persistSubmission(persistMember(contest), problem)
        val otherContest = persistContest()
        persistSubmission(persistMember(otherContest), persistProblem(otherContest))
        persistSubmission(member, problem).also { adapter.delete(it) }

        val ids = adapter.findAllByContestId(contest.id).map { it.id }

        assertEquals(setOf(first.id, second.id), ids.toSet())
    }

    @Test
    fun `findAllByContestIdAndMemberId returns the submissions of the member in the contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val mine = persistSubmission(member, problem)
        persistSubmission(persistMember(contest), problem)
        persistSubmission(member, problem).also { adapter.delete(it) }

        val ids = adapter.findAllByContestIdAndMemberId(contest.id, member.id).map { it.id }

        assertEquals(listOf(mine.id), ids)
    }

    @Test
    fun `findAllByContestAndUpdatedAtAfter returns the submissions updated after the instant`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val threshold = OffsetDateTime.now().minusHours(1)
        val recent = persistSubmission(member, problem, updatedAt = threshold.plusMinutes(10))
        persistSubmission(member, problem, updatedAt = threshold.minusMinutes(10))
        persistSubmission(member, problem, updatedAt = threshold.plusMinutes(20)).also { adapter.delete(it) }

        val ids = adapter.findAllByContestAndUpdatedAtAfter(contest.id, threshold).map { it.id }

        assertEquals(listOf(recent.id), ids)
    }

    @Test
    fun `saving a change refreshes updatedAt, so a submission judged after the freeze is found on unfreeze`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val frozenAt = OffsetDateTime.now().minusHours(1)
        val judging = persistSubmission(member, problem, Submission.Status.JUDGING, updatedAt = frozenAt.minusMinutes(10))

        judging.status = Submission.Status.JUDGED
        judging.answer = Submission.Answer.ACCEPTED
        adapter.save(judging)

        val ids = adapter.findAllByContestAndUpdatedAtAfter(contest.id, frozenAt).map { it.id }
        assertEquals(listOf(judging.id), ids)
    }

    @Test
    fun `findByContestIdAndStatus returns the submissions with the status`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val judging = persistSubmission(member, problem, Submission.Status.JUDGING)
        persistSubmission(member, problem, Submission.Status.JUDGED)
        persistSubmission(member, problem, Submission.Status.JUDGING).also { adapter.delete(it) }

        val ids = adapter.findByContestIdAndStatus(contest.id, Submission.Status.JUDGING).map { it.id }

        assertEquals(listOf(judging.id), ids)
    }

    @Test
    fun `findByIdAndContestId returns the submission with its relations only within its contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val submission = persistSubmission(member, problem)
        val deleted = persistSubmission(member, problem).also { adapter.delete(it) }

        val found = adapter.findByIdAndContestId(submission.id, contest.id)

        assertNotNull(found)
        assertEquals(member.id, found!!.member.id)
        assertEquals(problem.id, found.problem.id)
        assertEquals(submission.code.id, found.code.id)
        assertNull(adapter.findByIdAndContestId(submission.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestId(deleted.id, contest.id))
    }

    @Test
    fun `findAllByMemberIdAndProblemId returns the submissions of the member for the problem`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val match = persistSubmission(member, problem)
        persistSubmission(member, persistProblem(contest, letter = 'B'))
        persistSubmission(persistMember(contest), problem)
        persistSubmission(member, problem).also { adapter.delete(it) }

        val ids = adapter.findAllByMemberIdAndProblemId(member.id, problem.id).map { it.id }

        assertEquals(listOf(match.id), ids)
    }

    @Test
    fun `findAllByMemberIdAndProblemIdIn returns the submissions matching any pair`() {
        val contest = persistContest()
        val memberA = persistMember(contest)
        val memberB = persistMember(contest)
        val problemA = persistProblem(contest)
        val problemB = persistProblem(contest, letter = 'B')
        val aa = persistSubmission(memberA, problemA)
        val bb = persistSubmission(memberB, problemB)
        persistSubmission(memberA, problemB)
        persistSubmission(memberB, problemA)
        persistSubmission(memberA, problemA).also { adapter.delete(it) }

        val ids = adapter.findAllByMemberIdAndProblemIdIn(listOf(memberA.id to problemA.id, memberB.id to problemB.id)).map { it.id }

        assertEquals(setOf(aa.id, bb.id), ids.toSet())
        assertTrue(adapter.findAllByMemberIdAndProblemIdIn(emptyList()).isEmpty())
    }
}

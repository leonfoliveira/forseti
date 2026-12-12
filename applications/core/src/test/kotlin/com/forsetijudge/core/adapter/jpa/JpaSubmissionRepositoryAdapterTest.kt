package com.forsetijudge.core.adapter.jpa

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
    fun `findPageByContestId returns a page of the active submissions newest first`() {
        val contest = persistContest()
        val problem = persistProblem(contest)
        val ids =
            (1..3)
                .map { persistSubmission(persistMember(contest), problem).id }
                .sortedByDescending { it.toString() }
        persistSubmission(persistMember(contest), problem).also { adapter.delete(it) }

        assertEquals(ids.subList(0, 2), adapter.findPageByContestId(contest.id, null, 2).map { it.id })
        assertEquals(ids.subList(2, 3), adapter.findPageByContestId(contest.id, ids[1], 2).map { it.id })
    }

    @Test
    fun `findPageByContestIdAndMemberId returns the submissions of the member in the contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val mine = persistSubmission(member, problem)
        persistSubmission(persistMember(contest), problem)
        persistSubmission(member, problem).also { adapter.delete(it) }

        val ids = adapter.findPageByContestIdAndMemberId(contest.id, member.id, null, 50).map { it.id }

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
    fun `findAllByContestIdAndFilters returns every active submission of the contest when no filter is given`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val first = persistSubmission(member, problem, Submission.Status.JUDGED)
        val second = persistSubmission(persistMember(contest), persistProblem(contest, letter = 'B'), Submission.Status.FAILED)
        val otherContest = persistContest()
        persistSubmission(persistMember(otherContest), persistProblem(otherContest))
        persistSubmission(member, problem).also { adapter.delete(it) }

        val ids = adapter.findAllByContestIdAndFilters(contest.id, null, null, null).map { it.id }

        assertEquals(setOf(first.id, second.id), ids.toSet())
    }

    @Test
    fun `findAllByContestIdAndFilters applies each filter and their combination`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val otherMember = persistMember(contest)
        val problem = persistProblem(contest)
        val otherProblem = persistProblem(contest, letter = 'B')
        val target = persistSubmission(member, problem, Submission.Status.FAILED)
        val sameMemberJudged = persistSubmission(member, problem, Submission.Status.JUDGED)
        val sameMemberOtherProblem = persistSubmission(member, otherProblem, Submission.Status.FAILED)
        val otherMemberFailed = persistSubmission(otherMember, problem, Submission.Status.FAILED)
        persistSubmission(member, problem, Submission.Status.FAILED).also { adapter.delete(it) }

        fun ids(
            memberId: UUID?,
            problemId: UUID?,
            status: Submission.Status?,
        ) = adapter.findAllByContestIdAndFilters(contest.id, memberId, problemId, status).map { it.id }.toSet()

        assertEquals(setOf(target.id, sameMemberJudged.id, sameMemberOtherProblem.id), ids(member.id, null, null))
        assertEquals(setOf(target.id, sameMemberJudged.id, otherMemberFailed.id), ids(null, problem.id, null))
        assertEquals(
            setOf(target.id, sameMemberOtherProblem.id, otherMemberFailed.id),
            ids(null, null, Submission.Status.FAILED),
        )
        assertEquals(setOf(target.id), ids(member.id, problem.id, Submission.Status.FAILED))
        assertEquals(emptySet<UUID>(), ids(otherMember.id, otherProblem.id, null))
    }

    @Test
    fun `findAllByIdIn returns the active submissions with the relations needed to judge them`() {
        val contest = persistContest()
        val problem = persistProblem(contest)
        val first = persistSubmission(persistMember(contest), problem)
        val second = persistSubmission(persistMember(contest), problem)
        val deleted = persistSubmission(persistMember(contest), problem).also { adapter.delete(it) }

        val found = adapter.findAllByIdIn(listOf(first.id, second.id, deleted.id, first.id, UUID.randomUUID()))

        assertEquals(setOf(first.id, second.id), found.map { it.id }.toSet())
        assertEquals(2, found.size)
        found.forEach {
            assertEquals(contest.id, it.contest.id)
            assertEquals(problem.testCases.id, it.problem.testCases.id)
            assertNotNull(it.code.filename)
        }
        assertTrue(adapter.findAllByIdIn(emptyList()).isEmpty())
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

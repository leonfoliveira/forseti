package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.dao.DataIntegrityViolationException
import java.util.UUID

class JpaPrintRequestRepositoryAdapterTest(
    private val adapter: JpaPrintRequestRepositoryAdapter,
) : JpaAdapterTest() {
    private fun printRequest(
        contest: Contest,
        member: Member,
    ): PrintRequest {
        val problem = persistProblem(contest)
        val submission = persistSubmission(member, problem)
        return adapter.save(MockEntityFactory.printRequest(contest = contest, member = member, attachment = submission.code))
    }

    @Test
    fun `save rejects an attachment from another contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val otherContest = persistContest()
        val otherSubmission = persistSubmission(persistMember(otherContest), persistProblem(otherContest))

        assertThrows<DataIntegrityViolationException> {
            adapter.save(MockEntityFactory.printRequest(contest = contest, member = member, attachment = otherSubmission.code))
        }
    }

    @Test
    fun `findByIdAndContestId returns the print request with its relations only within its contest`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val printRequest = printRequest(contest, member)
        val deleted = printRequest(contest, member).also { adapter.delete(it) }

        val found = adapter.findByIdAndContestId(printRequest.id, contest.id)

        assertNotNull(found)
        assertEquals(printRequest.id, found!!.id)
        assertEquals(member.id, found.member.id)
        assertEquals(printRequest.attachment.id, found.attachment.id)
        assertNull(adapter.findByIdAndContestId(printRequest.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestId(deleted.id, contest.id))
    }

    @Test
    fun `findPageByContestId returns the active print requests of the contest newest first`() {
        val contest = persistContest()
        val first = printRequest(contest, persistMember(contest))
        val second = printRequest(contest, persistMember(contest))
        val otherContest = persistContest()
        printRequest(otherContest, persistMember(otherContest))
        printRequest(contest, persistMember(contest)).also { adapter.delete(it) }

        val ids = adapter.findPageByContestId(contest.id, null, 50).map { it.id }

        assertEquals(listOf(first.id, second.id).sortedByDescending { it.toString() }, ids)
    }

    @Test
    fun `findPageByContestIdAndMemberId returns the print requests of the member`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val mine = printRequest(contest, member)
        printRequest(contest, persistMember(contest))
        printRequest(contest, member).also { adapter.delete(it) }

        val ids = adapter.findPageByContestIdAndMemberId(contest.id, member.id, null, 50).map { it.id }

        assertEquals(listOf(mine.id), ids)
    }
}

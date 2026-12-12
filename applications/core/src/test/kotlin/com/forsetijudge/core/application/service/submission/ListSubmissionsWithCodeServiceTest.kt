package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsWithCodeUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.util.UUID

class ListSubmissionsWithCodeServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val service = ListSubmissionsWithCodeService(contestRepository, memberRepository, submissionRepository)

    @AfterEach
    fun tearDown() {
        TestAuthentication.clear()
    }

    private fun member(type: Member.Type): Member {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member(contest = contest, type = type)
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        return member
    }

    @Test
    fun `lists the submissions with code for staff`() {
        val member = member(Member.Type.STAFF)
        val before = UUID.randomUUID()
        val submission = MockEntityFactory.submission()
        whenever(submissionRepository.findPageByContestId(member.contest!!.id, before, Params.PAGE_SIZE)).thenReturn(listOf(submission))

        val result = service.execute(ListSubmissionsWithCodeUseCase.Command(member.contest!!.id, before))

        assertEquals(listOf(submission.id), result.map { it.id })
    }

    @Test
    fun `refuses non staff members`() {
        val member = member(Member.Type.CONTESTANT)

        assertThrows<ForbiddenException> { service.execute(ListSubmissionsWithCodeUseCase.Command(member.contest!!.id)) }
    }

    @Test
    fun `throws NotFoundException when the contest does not exist`() {
        TestAuthentication.setMember(MockEntityFactory.member())

        assertThrows<NotFoundException> { service.execute(ListSubmissionsWithCodeUseCase.Command(UUID.randomUUID())) }
    }

    @Test
    fun `throws NotFoundException when the member does not exist`() {
        val contest = MockEntityFactory.contest()
        TestAuthentication.setMember(MockEntityFactory.member())
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)

        assertThrows<NotFoundException> { service.execute(ListSubmissionsWithCodeUseCase.Command(contest.id)) }
    }
}

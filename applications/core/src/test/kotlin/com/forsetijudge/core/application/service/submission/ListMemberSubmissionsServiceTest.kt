package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.ListMemberSubmissionsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime
import java.util.UUID

class ListMemberSubmissionsServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val service = ListMemberSubmissionsService(contestRepository, memberRepository, submissionRepository, TestDateTimeUtil.system())

    @AfterEach
    fun tearDown() {
        TestAuthentication.clear()
    }

    private fun member(
        type: Member.Type = Member.Type.CONTESTANT,
        startAt: OffsetDateTime = OffsetDateTime.now().minusHours(1),
    ): Member {
        val contest = MockEntityFactory.contest(startAt = startAt)
        val member = MockEntityFactory.member(contest = contest, type = type)
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        return member
    }

    @Test
    fun `lists the submissions of the contestant before the cursor`() {
        val member = member()
        val before = UUID.randomUUID()
        val submission = MockEntityFactory.submission(member = member)
        whenever(
            submissionRepository.findPageByContestIdAndMemberId(member.contest!!.id, member.id, before, Params.PAGE_SIZE),
        ).thenReturn(listOf(submission))

        val result = service.execute(ListMemberSubmissionsUseCase.Command(member.contest!!.id, before))

        assertEquals(listOf(submission.id), result.map { it.id })
    }

    @Test
    fun `refuses non contestants`() {
        val member = member(type = Member.Type.JUDGE)

        assertThrows<ForbiddenException> { service.execute(ListMemberSubmissionsUseCase.Command(member.contest!!.id)) }
    }

    @Test
    fun `refuses contestants before the contest starts`() {
        val member = member(startAt = OffsetDateTime.now().plusHours(1))

        assertThrows<ForbiddenException> { service.execute(ListMemberSubmissionsUseCase.Command(member.contest!!.id)) }
    }

    @Test
    fun `throws NotFoundException when the contest does not exist`() {
        TestAuthentication.setMember(MockEntityFactory.member())

        assertThrows<NotFoundException> { service.execute(ListMemberSubmissionsUseCase.Command(UUID.randomUUID())) }
    }

    @Test
    fun `throws NotFoundException when the member does not exist`() {
        val contest = MockEntityFactory.contest()
        TestAuthentication.setMember(MockEntityFactory.member())
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)

        assertThrows<NotFoundException> { service.execute(ListMemberSubmissionsUseCase.Command(contest.id)) }
    }
}

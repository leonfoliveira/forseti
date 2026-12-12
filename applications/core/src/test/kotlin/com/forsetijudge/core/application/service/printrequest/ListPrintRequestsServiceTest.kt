package com.forsetijudge.core.application.service.printrequest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.printrequest.ListPrintRequestsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime
import java.util.UUID

class ListPrintRequestsServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val printRequestRepository = mock<PrintRequestRepository>()
    private val service =
        ListPrintRequestsService(contestRepository, memberRepository, printRequestRepository, TestDateTimeUtil.system())
    private val before = UUID.randomUUID()

    @AfterEach
    fun tearDown() {
        TestAuthentication.clear()
    }

    private fun setUp(
        type: Member.Type,
        contest: com.forsetijudge.core.domain.entity.Contest = MockEntityFactory.contest(),
    ): Member {
        val member = MockEntityFactory.member(contest = contest, type = type)
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        return member
    }

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["ROOT", "ADMIN", "AUDITOR", "STAFF"])
    fun `lists every print request for staff`(type: Member.Type) {
        val member = setUp(type)
        val contestId = member.contest!!.id
        val printRequest = MockEntityFactory.printRequest(contest = member.contest!!)
        whenever(printRequestRepository.findPageByContestId(contestId, before, Params.PAGE_SIZE)).thenReturn(listOf(printRequest))

        assertEquals(listOf(printRequest.id), service.execute(ListPrintRequestsUseCase.Command(contestId, before)).map { it.id })
    }

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["CONTESTANT", "UNOFFICIAL_CONTESTANT"])
    fun `lists own print requests for contestants`(type: Member.Type) {
        val member = setUp(type)
        val contestId = member.contest!!.id
        val printRequest = MockEntityFactory.printRequest(contest = member.contest!!, member = member)
        whenever(
            printRequestRepository.findPageByContestIdAndMemberId(contestId, member.id, before, Params.PAGE_SIZE),
        ).thenReturn(listOf(printRequest))

        assertEquals(listOf(printRequest.id), service.execute(ListPrintRequestsUseCase.Command(contestId, before)).map { it.id })
    }

    @Test
    fun `refuses contestants before the contest starts`() {
        val member = setUp(Member.Type.CONTESTANT, MockEntityFactory.contest(startAt = OffsetDateTime.now().plusHours(1)))

        assertThrows<ForbiddenException> { service.execute(ListPrintRequestsUseCase.Command(member.contest!!.id)) }
    }

    @Test
    fun `refuses judges`() {
        val member = setUp(Member.Type.JUDGE)

        assertThrows<ForbiddenException> { service.execute(ListPrintRequestsUseCase.Command(member.contest!!.id)) }
    }

    @Test
    fun `throws NotFoundException when the contest does not exist`() {
        TestAuthentication.setMember(MockEntityFactory.member())

        assertThrows<NotFoundException> { service.execute(ListPrintRequestsUseCase.Command(UUID.randomUUID())) }
    }

    @Test
    fun `throws NotFoundException when the member does not exist`() {
        val contest = MockEntityFactory.contest()
        TestAuthentication.setMember(MockEntityFactory.member())
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)

        assertThrows<NotFoundException> { service.execute(ListPrintRequestsUseCase.Command(contest.id)) }
    }
}

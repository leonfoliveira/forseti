package com.forsetijudge.core.application.service.balloon

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.response.balloon.toResponseDTO
import com.forsetijudge.core.port.input.usecase.balloon.ListBalloonsUseCase
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever

class ListBalloonsServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val balloonRepository = mock<BalloonRepository>()
    private val service = ListBalloonsService(contestRepository, memberRepository, balloonRepository)

    private val contest = MockEntityFactory.contest()
    private val before = IdGenerator.getUUID()
    private val command = ListBalloonsUseCase.Command(contestId = contest.id, before = before)

    private fun given(member: Member) {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
    }

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    @ParameterizedTest
    @EnumSource(value = Member.Type::class, names = ["ADMIN", "STAFF", "AUDITOR"])
    fun `lists a page of the balloon queue`(type: Member.Type) {
        given(MockEntityFactory.member(contest = contest, type = type))
        val balloon = MockEntityFactory.balloon(contest = contest)
        whenever(balloonRepository.findPageByContestId(contest.id, before, Params.PAGE_SIZE)).thenReturn(listOf(balloon))

        val result = service.execute(command)

        assertEquals(listOf(balloon.toResponseDTO()), result)
    }

    @Test
    fun `throws when the contest does not exist`() {
        val staff = MockEntityFactory.member(contest = contest, type = Member.Type.STAFF)
        given(staff)
        whenever(contestRepository.findById(contest.id)).thenReturn(null)

        assertThrows<NotFoundException> { service.execute(command) }
    }

    @Test
    fun `throws when the member does not exist`() {
        val staff = MockEntityFactory.member(contest = contest, type = Member.Type.STAFF)
        given(staff)
        whenever(memberRepository.findByIdAndContestIdOrRoot(staff.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> { service.execute(command) }
    }

    @ParameterizedTest
    @EnumSource(value = Member.Type::class, names = ["JUDGE", "CONTESTANT", "UNOFFICIAL_CONTESTANT"])
    fun `refuses members that do not see the balloon queue`(type: Member.Type) {
        given(MockEntityFactory.member(contest = contest, type = type))

        assertThrows<ForbiddenException> { service.execute(command) }
    }

    @Test
    fun `refuses when the balloon queue is disabled`() {
        contest.settings = Contest.Settings(isBalloonEnabled = false)
        given(MockEntityFactory.member(contest = contest, type = Member.Type.STAFF))

        assertThrows<ForbiddenException> { service.execute(command) }
    }
}

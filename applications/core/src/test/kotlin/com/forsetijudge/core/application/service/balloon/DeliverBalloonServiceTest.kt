package com.forsetijudge.core.application.service.balloon

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.BalloonEvent
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.balloon.DeliverBalloonUseCase
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class DeliverBalloonServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val balloonRepository = mock<BalloonRepository>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val dateTimeUtil = mock<DateTimeUtil>()
    private val service =
        DeliverBalloonService(contestRepository, memberRepository, balloonRepository, businessEventPublisher, dateTimeUtil)

    private val now = OffsetDateTime.now()
    private val contest = MockEntityFactory.contest()
    private val staff = MockEntityFactory.member(contest = contest, type = Member.Type.STAFF)
    private val balloon = MockEntityFactory.balloon(contest = contest)
    private val command = DeliverBalloonUseCase.Command(contestId = contest.id, balloonId = balloon.id, version = 1L)

    private fun given(member: Member = staff) {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
        whenever(balloonRepository.findByIdAndContestId(balloon.id, contest.id)).thenReturn(balloon)
        whenever(dateTimeUtil.now()).thenReturn(now)
    }

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    @ParameterizedTest
    @EnumSource(value = Member.Type::class, names = ["ADMIN", "STAFF"])
    fun `marks the balloon as delivered`(type: Member.Type) {
        given(MockEntityFactory.member(contest = contest, type = type))

        val result = service.execute(command)

        assertEquals(now, balloon.deliveredAt)
        assertEquals(now, result.deliveredAt)
        verify(balloonRepository).save(balloon)
        verify(businessEventPublisher).publish(BalloonEvent.Updated(balloon.id))
    }

    @Test
    fun `lets root deliver balloons`() {
        given(MockEntityFactory.member(type = Member.Type.ROOT))

        service.execute(command)

        assertEquals(now, balloon.deliveredAt)
    }

    @Test
    fun `throws when the contest does not exist`() {
        given()
        whenever(contestRepository.findById(contest.id)).thenReturn(null)

        assertThrows<NotFoundException> { service.execute(command) }
    }

    @Test
    fun `throws when the member does not exist`() {
        given()
        whenever(memberRepository.findByIdAndContestIdOrRoot(staff.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> { service.execute(command) }
    }

    @Test
    fun `throws when the balloon does not exist`() {
        given()
        whenever(balloonRepository.findByIdAndContestId(balloon.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> { service.execute(command) }
    }

    @ParameterizedTest
    @EnumSource(value = Member.Type::class, names = ["JUDGE", "AUDITOR", "CONTESTANT", "UNOFFICIAL_CONTESTANT"])
    fun `refuses members that do not deliver balloons`(type: Member.Type) {
        given(MockEntityFactory.member(contest = contest, type = type))

        assertThrows<ForbiddenException> { service.execute(command) }
        verify(balloonRepository, never()).save(any())
    }

    @Test
    fun `rejects a change made from an outdated version`() {
        given()

        assertThrows<ConflictException> { service.execute(command.copy(version = 99L)) }
        verify(balloonRepository, never()).save(any())
    }

    @Test
    fun `refuses when the balloon queue is disabled`() {
        contest.settings = Contest.Settings(isBalloonEnabled = false)
        given()

        assertThrows<ForbiddenException> { service.execute(command) }
        verify(balloonRepository, never()).save(any())
    }

    @Test
    fun `refuses a balloon that was already delivered`() {
        balloon.deliveredAt = now.minusMinutes(1)
        given()

        assertThrows<ForbiddenException> { service.execute(command) }
        verify(balloonRepository, never()).save(any())
    }
}

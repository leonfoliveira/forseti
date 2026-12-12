package com.forsetijudge.core.application.helper

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class ContestViewerAuthorizerTest {
    private val memberRepository = mock<MemberRepository>()
    private val authorizer = ContestViewerAuthorizer(memberRepository, TestDateTimeUtil.system())
    private val notStarted = MockEntityFactory.contest(startAt = OffsetDateTime.now().plusHours(1))

    @AfterEach
    fun tearDown() {
        TestAuthentication.clear()
    }

    @Test
    fun `returns null for a spectator of a started contest with spectators enabled`() {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(isSpectatorEnabled = true))

        assertNull(authorizer.authorize(contest))
    }

    @Test
    fun `treats a member of another contest as a spectator`() {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(isSpectatorEnabled = true))
        TestAuthentication.setMember(MockEntityFactory.member())

        assertNull(authorizer.authorize(contest))
    }

    @Test
    fun `refuses spectators when spectators are disabled`() {
        val contest = MockEntityFactory.contest(settings = Contest.Settings(isSpectatorEnabled = false))

        assertThrows<ForbiddenException> { authorizer.authorize(contest) }
    }

    @Test
    fun `refuses spectators before the contest starts`() {
        assertThrows<ForbiddenException> { authorizer.authorize(notStarted) }
    }

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["ROOT", "ADMIN", "JUDGE", "STAFF", "AUDITOR"])
    fun `returns the jury member also before the contest starts`(type: Member.Type) {
        val member = MockEntityFactory.member(contest = notStarted, type = type)
        TestAuthentication.setMember(member)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, notStarted.id)).thenReturn(member)

        assertEquals(member, authorizer.authorize(notStarted))
    }

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["CONTESTANT", "UNOFFICIAL_CONTESTANT"])
    fun `returns the contestant once the contest starts`(type: Member.Type) {
        val contest = MockEntityFactory.contest()
        val member = MockEntityFactory.member(contest = contest, type = type)
        TestAuthentication.setMember(member)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)

        assertEquals(member, authorizer.authorize(contest))
    }

    @Test
    fun `refuses contestants before the contest starts`() {
        val member = MockEntityFactory.member(contest = notStarted)
        TestAuthentication.setMember(member)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, notStarted.id)).thenReturn(member)

        assertThrows<ForbiddenException> { authorizer.authorize(notStarted) }
    }
}

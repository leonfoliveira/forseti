package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsWithCodeAndExecutionsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.util.UUID

class ListSubmissionsWithCodeAndExecutionsServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val executionRepository = mock<ExecutionRepository>()
    private val service =
        ListSubmissionsWithCodeAndExecutionsService(contestRepository, memberRepository, submissionRepository, executionRepository)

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

    @ParameterizedTest
    @EnumSource(Member.Type::class, names = ["ROOT", "ADMIN", "JUDGE", "AUDITOR"])
    fun `lists the submissions with their executions for the jury`(type: Member.Type) {
        val member = member(type)
        val before = UUID.randomUUID()
        val submission = MockEntityFactory.submission()
        val execution = MockEntityFactory.execution(submission = submission)
        whenever(submissionRepository.findPageByContestId(member.contest!!.id, before, Params.PAGE_SIZE)).thenReturn(listOf(submission))
        whenever(executionRepository.findAllBySubmissionIdIn(listOf(submission.id))).thenReturn(listOf(execution))

        val result = service.execute(ListSubmissionsWithCodeAndExecutionsUseCase.Command(member.contest!!.id, before))

        assertEquals(listOf(submission.id), result.map { it.id })
        assertEquals(listOf(execution.id.toString()), result.single().executions.map { it.id.toString() })
    }

    @Test
    fun `refuses staff`() {
        val member = member(Member.Type.STAFF)

        assertThrows<ForbiddenException> {
            service.execute(ListSubmissionsWithCodeAndExecutionsUseCase.Command(member.contest!!.id))
        }
    }

    @Test
    fun `throws NotFoundException when the contest does not exist`() {
        TestAuthentication.setMember(MockEntityFactory.member())

        assertThrows<NotFoundException> {
            service.execute(ListSubmissionsWithCodeAndExecutionsUseCase.Command(UUID.randomUUID()))
        }
    }

    @Test
    fun `throws NotFoundException when the member does not exist`() {
        val contest = MockEntityFactory.contest()
        TestAuthentication.setMember(MockEntityFactory.member())
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)

        assertThrows<NotFoundException> { service.execute(ListSubmissionsWithCodeAndExecutionsUseCase.Command(contest.id)) }
    }
}

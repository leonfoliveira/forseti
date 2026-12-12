package com.forsetijudge.core.application.service.printrequest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.attachment.AttachmentCommiter
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.domain.event.PrintRequestEvent
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.printrequest.CreatePrintRequestUseCase
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class CreatePrintRequestServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val attachmentRepository = mock<AttachmentRepository>()
    private val attachmentCommiter = mock<AttachmentCommiter>()
    private val printRequestRepository = mock<PrintRequestRepository>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val service =
        CreatePrintRequestService(
            contestRepository,
            memberRepository,
            attachmentRepository,
            attachmentCommiter,
            printRequestRepository,
            businessEventPublisher,
            dateTimeUtil = TestDateTimeUtil.system(),
        )

    val contest =
        MockEntityFactory.contest(startAt = OffsetDateTime.now().minusDays(1), endAt = OffsetDateTime.now().plusDays(1))
    val member = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)
    val committedAttachment =
        MockEntityFactory.attachment(
            contest = contest,
            member = member,
            context = Attachment.Context.SUBMISSION_CODE,
            isCommited = true,
        )

    private fun givenContestAndMember() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(member)
    }

    private fun command(attachment: Attachment) = CreatePrintRequestUseCase.Command(contestId = contest.id, attachmentId = attachment.id)

    @Test
    fun `should throw NotFoundException when contest does not exist`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(null)

        assertThrows<NotFoundException> { service.execute(command(committedAttachment)) }
    }

    @Test
    fun `should throw NotFoundException when member does not exist`() {
        TestAuthentication.setMember(member)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> { service.execute(command(committedAttachment)) }
    }

    @Test
    fun `should throw NotFoundException when attachment does not exist`() {
        givenContestAndMember()
        whenever(attachmentRepository.findByIdAndContestId(committedAttachment.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> { service.execute(command(committedAttachment)) }
    }

    @Test
    fun `should throw ForbiddenException when contest has ended`() {
        TestAuthentication.setMember(member)
        val endedContest = MockEntityFactory.contest(endAt = OffsetDateTime.now().minusDays(1))
        val endedMember = MockEntityFactory.member(type = Member.Type.CONTESTANT, contest = endedContest)
        val attachment =
            MockEntityFactory.attachment(
                contest = endedContest,
                member = endedMember,
                context = Attachment.Context.SUBMISSION_CODE,
                isCommited = true,
            )
        whenever(contestRepository.findById(endedContest.id)).thenReturn(endedContest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, endedContest.id)).thenReturn(endedMember)
        whenever(attachmentRepository.findByIdAndContestId(attachment.id, endedContest.id)).thenReturn(attachment)

        assertThrows<ForbiddenException> {
            service.execute(CreatePrintRequestUseCase.Command(contestId = endedContest.id, attachmentId = attachment.id))
        }
    }

    @Test
    fun `should throw ForbiddenException when contest is paused`() {
        TestAuthentication.setMember(member)
        val pausedContest = MockEntityFactory.contest(pausedAt = OffsetDateTime.now())
        val pausedMember = MockEntityFactory.member(type = Member.Type.CONTESTANT, contest = pausedContest)
        val attachment =
            MockEntityFactory.attachment(
                contest = pausedContest,
                member = pausedMember,
                context = Attachment.Context.SUBMISSION_CODE,
                isCommited = true,
            )
        whenever(contestRepository.findById(pausedContest.id)).thenReturn(pausedContest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(member.id, pausedContest.id)).thenReturn(pausedMember)
        whenever(attachmentRepository.findByIdAndContestId(attachment.id, pausedContest.id)).thenReturn(attachment)

        assertThrows<ForbiddenException> {
            service.execute(CreatePrintRequestUseCase.Command(contestId = pausedContest.id, attachmentId = attachment.id))
        }
    }

    @Test
    fun `should throw ForbiddenException when print requests are disabled`() {
        givenContestAndMember()
        contest.settings.isPrintRequestEnabled = false
        whenever(attachmentRepository.findByIdAndContestId(committedAttachment.id, contest.id)).thenReturn(committedAttachment)

        assertThrows<ForbiddenException> { service.execute(command(committedAttachment)) }
    }

    @Test
    fun `should throw ForbiddenException when attachment does not belong to member`() {
        givenContestAndMember()
        val otherMember = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)
        val otherAttachment =
            MockEntityFactory.attachment(
                contest = contest,
                member = otherMember,
                context = Attachment.Context.SUBMISSION_CODE,
                isCommited = true,
            )
        whenever(attachmentRepository.findByIdAndContestId(otherAttachment.id, contest.id)).thenReturn(otherAttachment)

        assertThrows<ForbiddenException> { service.execute(command(otherAttachment)) }
    }

    @Test
    fun `should throw ForbiddenException when attachment is not submission code`() {
        givenContestAndMember()
        val attachment =
            MockEntityFactory.attachment(
                contest = contest,
                member = member,
                context = Attachment.Context.PROBLEM_DESCRIPTION,
                isCommited = true,
            )
        whenever(attachmentRepository.findByIdAndContestId(attachment.id, contest.id)).thenReturn(attachment)

        assertThrows<ForbiddenException> { service.execute(command(attachment)) }
    }

    @Test
    fun `should create print request for a committed attachment without committing it again`() {
        givenContestAndMember()
        whenever(attachmentRepository.findByIdAndContestId(committedAttachment.id, contest.id)).thenReturn(committedAttachment)

        val result = service.execute(command(committedAttachment))

        assertEquals(committedAttachment.id, result.attachment.id)
        assertEquals(member.id, result.memberId)
        verify(attachmentCommiter, never()).commit(any(), any(), any())
        val captor = argumentCaptor<PrintRequest>()
        verify(printRequestRepository).save(captor.capture())
        assertEquals(contest, captor.firstValue.contest)
        assertEquals(member, captor.firstValue.member)
        assertEquals(committedAttachment, captor.firstValue.attachment)
        verify(businessEventPublisher).publish(any<PrintRequestEvent.Created>())
    }

    @Test
    fun `should commit a standalone attachment and create print request`() {
        givenContestAndMember()
        val standalone =
            MockEntityFactory.attachment(
                contest = contest,
                member = member,
                context = Attachment.Context.SUBMISSION_CODE,
                isCommited = false,
            )
        whenever(attachmentRepository.findByIdAndContestId(standalone.id, contest.id)).thenReturn(standalone)
        whenever(attachmentCommiter.commit(standalone.id, contest.id, Attachment.Context.SUBMISSION_CODE)).thenReturn(standalone)

        val result = service.execute(command(standalone))

        assertEquals(standalone.id, result.attachment.id)
        verify(attachmentCommiter).commit(standalone.id, contest.id, Attachment.Context.SUBMISSION_CODE)
        verify(printRequestRepository).save(any<PrintRequest>())
        verify(businessEventPublisher).publish(any<PrintRequestEvent.Created>())
    }
}

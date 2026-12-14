package com.forsetijudge.core.application.service.printrequest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.domain.event.PrintRequestEvent
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.input.usecase.printrequest.UpdateStatusPrintRequestUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class UpdateStatusPrintRequestServiceTest {
    private val contestRepository = mock<ContestRepository>()
    private val memberRepository = mock<MemberRepository>()
    private val printRequestRepository = mock<PrintRequestRepository>()
    private val businessEventPublisher = mock<BusinessEventPublisher>()
    private val service =
        UpdateStatusPrintRequestService(
            contestRepository,
            memberRepository,
            printRequestRepository,
            businessEventPublisher,
        )

    val contest =
        MockEntityFactory.contest(startAt = OffsetDateTime.now().minusDays(1), endAt = OffsetDateTime.now().plusDays(1))
    val adminMember = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
    val printRequest = MockEntityFactory.printRequest()

    @Test
    fun `should throw NotFoundException when contest does not exist`() {
        TestAuthentication.setMember(adminMember)
        whenever(contestRepository.findById(contest.id)).thenReturn(null)

        assertThrows<NotFoundException> {
            service.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contest.id,
                    printRequestId = printRequest.id,
                    version = 1L,
                    status = PrintRequest.Status.COMPLETED,
                ),
            )
        }
    }

    @Test
    fun `should throw NotFoundException when member does not exist`() {
        TestAuthentication.setMember(adminMember)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(adminMember.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> {
            service.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contest.id,
                    printRequestId = printRequest.id,
                    version = 1L,
                    status = PrintRequest.Status.COMPLETED,
                ),
            )
        }
    }

    @Test
    fun `should throw NotFoundException when print request does not exist`() {
        TestAuthentication.setMember(adminMember)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(adminMember.id, contest.id)).thenReturn(
            adminMember,
        )
        whenever(printRequestRepository.findByIdAndContestId(printRequest.id, contest.id)).thenReturn(null)

        assertThrows<NotFoundException> {
            service.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contest.id,
                    printRequestId = printRequest.id,
                    version = 1L,
                    status = PrintRequest.Status.COMPLETED,
                ),
            )
        }
    }

    @Test
    fun `should throw ForbiddenException when member is not root, admin, or staff`() {
        TestAuthentication.setMember(adminMember)
        val contestantMember = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)

        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(adminMember.id, contest.id)).thenReturn(
            contestantMember,
        )
        whenever(printRequestRepository.findByIdAndContestId(printRequest.id, contest.id)).thenReturn(printRequest)

        assertThrows<ForbiddenException> {
            service.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contest.id,
                    printRequestId = printRequest.id,
                    version = 1L,
                    status = PrintRequest.Status.COMPLETED,
                ),
            )
        }
    }

    @Test
    fun `should throw ForbiddenException when print requests are not enabled for the contest`() {
        val contestWithPrintRequestsDisabled =
            MockEntityFactory.contest(
                startAt = OffsetDateTime.now().minusDays(1),
                endAt = OffsetDateTime.now().plusDays(1),
            )
        val adminMember = MockEntityFactory.member(contest = contestWithPrintRequestsDisabled, type = Member.Type.ADMIN)
        TestAuthentication.setMember(adminMember)
        contestWithPrintRequestsDisabled.settings.isPrintRequestEnabled = false

        whenever(contestRepository.findById(contestWithPrintRequestsDisabled.id)).thenReturn(
            contestWithPrintRequestsDisabled,
        )
        whenever(
            memberRepository.findByIdAndContestIdOrRoot(
                adminMember.id,
                contestWithPrintRequestsDisabled.id,
            ),
        ).thenReturn(
            adminMember,
        )
        whenever(
            printRequestRepository.findByIdAndContestId(
                printRequest.id,
                contestWithPrintRequestsDisabled.id,
            ),
        ).thenReturn(
            printRequest,
        )

        assertThrows<ForbiddenException> {
            service.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contestWithPrintRequestsDisabled.id,
                    printRequestId = printRequest.id,
                    version = 1L,
                    status = PrintRequest.Status.COMPLETED,
                ),
            )
        }
    }

    @Test
    fun `should throw ForbiddenException when trying to change status to PENDING`() {
        TestAuthentication.setMember(adminMember)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(adminMember.id, contest.id)).thenReturn(
            adminMember,
        )
        whenever(printRequestRepository.findByIdAndContestId(printRequest.id, contest.id)).thenReturn(printRequest)

        assertThrows<ForbiddenException> {
            service.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contest.id,
                    printRequestId = printRequest.id,
                    version = 1L,
                    status = PrintRequest.Status.PENDING,
                ),
            )
        }
    }

    @Test
    fun `should throw ForbiddenException when trying to change status of a PrintRequest that is not PENDING`() {
        TestAuthentication.setMember(adminMember)
        val completedPrintRequest = MockEntityFactory.printRequest(status = PrintRequest.Status.COMPLETED)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(adminMember.id, contest.id)).thenReturn(
            adminMember,
        )
        whenever(printRequestRepository.findByIdAndContestId(completedPrintRequest.id, contest.id)).thenReturn(
            completedPrintRequest,
        )

        assertThrows<ForbiddenException> {
            service.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contest.id,
                    printRequestId = completedPrintRequest.id,
                    version = 1L,
                    status = PrintRequest.Status.COMPLETED,
                ),
            )
        }
    }

    @Test
    fun `should update print request status successfully`() {
        TestAuthentication.setMember(adminMember)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(adminMember.id, contest.id)).thenReturn(
            adminMember,
        )
        whenever(printRequestRepository.findByIdAndContestId(printRequest.id, contest.id)).thenReturn(printRequest)

        val result =
            service.execute(
                UpdateStatusPrintRequestUseCase.Command(
                    contestId = contest.id,
                    printRequestId = printRequest.id,
                    version = 1L,
                    status = PrintRequest.Status.COMPLETED,
                ),
            )

        assertEquals(printRequest.id, result.id)
        assertEquals(PrintRequest.Status.COMPLETED, printRequest.status)
        verify(printRequestRepository).save(printRequest)
        verify(businessEventPublisher).publish(any<PrintRequestEvent.Updated>())
    }

    @Test
    fun `rejects a change made from an outdated version`() {
        TestAuthentication.setMember(adminMember)
        whenever(contestRepository.findById(contest.id)).thenReturn(contest)
        whenever(memberRepository.findByIdAndContestIdOrRoot(adminMember.id, contest.id)).thenReturn(
            adminMember,
        )
        whenever(printRequestRepository.findByIdAndContestId(printRequest.id, contest.id)).thenReturn(printRequest)

        val result =

            // Made from an outdated copy, so it would overwrite the changes made since
            assertThrows<ConflictException> {
                service.execute(
                    UpdateStatusPrintRequestUseCase.Command(
                        contestId = contest.id,
                        printRequestId = printRequest.id,
                        version = 99L,
                        status = PrintRequest.Status.COMPLETED,
                    ),
                )
            }
    }
}

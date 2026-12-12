package com.forsetijudge.core.application.service.printrequest

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.printrequest.PrintRequestResponseDTO
import com.forsetijudge.core.port.dto.response.printrequest.toResponseDTO
import com.forsetijudge.core.port.input.usecase.printrequest.ListPrintRequestsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.PrintRequestRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ListPrintRequestsService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val printRequestRepository: PrintRequestRepository,
    private val dateTimeUtil: DateTimeUtil,
) : ListPrintRequestsUseCase {
    private val logger = SafeLogger(this::class)

    @Transactional(readOnly = true)
    override fun execute(command: ListPrintRequestsUseCase.Command): List<PrintRequestResponseDTO> {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Listing print requests of contest with id: ${command.contestId} before: ${command.before}")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id $contextMemberId in this contest")
        val isContestant = member.type in CONTESTANT_TYPES

        val authorizer =
            ContestAuthorizer(contest, member)
                .requireMemberToBelong()
                .requireMemberType(*(STAFF_TYPES + CONTESTANT_TYPES).toTypedArray())
        if (isContestant) {
            authorizer.requireContestStarted(dateTimeUtil.now())
        }
        authorizer.throwIfErrors()

        val printRequests =
            if (isContestant) {
                printRequestRepository.findPageByContestIdAndMemberId(contest.id, member.id, command.before, Params.PAGE_SIZE)
            } else {
                printRequestRepository.findPageByContestId(contest.id, command.before, Params.PAGE_SIZE)
            }

        return printRequests.map { it.toResponseDTO() }
    }

    private companion object {
        val STAFF_TYPES = setOf(Member.Type.ROOT, Member.Type.ADMIN, Member.Type.AUDITOR, Member.Type.STAFF)
        val CONTESTANT_TYPES = setOf(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT)
    }
}

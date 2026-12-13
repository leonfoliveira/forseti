package com.forsetijudge.core.application.service.balloon

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.balloon.BalloonResponseDTO
import com.forsetijudge.core.port.dto.response.balloon.toResponseDTO
import com.forsetijudge.core.port.input.usecase.balloon.ListBalloonsUseCase
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ListBalloonsService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val balloonRepository: BalloonRepository,
) : ListBalloonsUseCase {
    private val logger = SafeLogger(this::class)

    @Transactional(readOnly = true)
    override fun execute(command: ListBalloonsUseCase.Command): List<BalloonResponseDTO> {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Listing balloons of contest with id: ${command.contestId} before: ${command.before}")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN, Member.Type.STAFF, Member.Type.AUDITOR)
            .throwIfErrors()

        if (!contest.settings.isBalloonEnabled) {
            throw ForbiddenException("Balloons are not enabled for this contest")
        }

        return balloonRepository
            .findPageByContestId(contest.id, command.before, Params.PAGE_SIZE)
            .map { it.toResponseDTO() }
    }
}

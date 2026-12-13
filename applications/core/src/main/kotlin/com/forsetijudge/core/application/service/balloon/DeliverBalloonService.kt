package com.forsetijudge.core.application.service.balloon

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.event.BalloonEvent
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.balloon.BalloonResponseDTO
import com.forsetijudge.core.port.dto.response.balloon.toResponseDTO
import com.forsetijudge.core.port.input.usecase.balloon.DeliverBalloonUseCase
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class DeliverBalloonService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val balloonRepository: BalloonRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : DeliverBalloonUseCase {
    private val logger = SafeLogger(this::class)

    @Transactional
    override fun execute(command: DeliverBalloonUseCase.Command): BalloonResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Delivering balloon with id: ${command.balloonId} by member with id: $contextMemberId")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Contest with id ${command.contestId} not found")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Member with id $contextMemberId not found")
        val balloon =
            balloonRepository.findByIdAndContestId(command.balloonId, command.contestId)
                ?: throw NotFoundException("Balloon with id ${command.balloonId} not found")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN, Member.Type.STAFF)
            .throwIfErrors()

        balloon.requireVersion(command.version)

        if (!contest.settings.isBalloonEnabled) {
            throw ForbiddenException("Balloons are not enabled for this contest")
        }
        if (balloon.deliveredAt != null) {
            throw ForbiddenException("Balloon with id ${command.balloonId} was already delivered")
        }

        balloon.deliveredAt = dateTimeUtil.now()

        balloonRepository.save(balloon)
        businessEventPublisher.publish(BalloonEvent.Updated(balloon.id))

        logger.info("Successfully delivered balloon with id: ${command.balloonId}")
        return balloon.toResponseDTO()
    }
}

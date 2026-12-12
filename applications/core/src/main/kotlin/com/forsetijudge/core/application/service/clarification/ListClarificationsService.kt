package com.forsetijudge.core.application.service.clarification

import com.forsetijudge.core.application.helper.ContestViewerAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.clarification.ClarificationResponseDTO
import com.forsetijudge.core.port.dto.response.clarification.toResponseDTO
import com.forsetijudge.core.port.input.usecase.clarification.ListClarificationsUseCase
import com.forsetijudge.core.port.output.repository.ClarificationRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ListClarificationsService(
    private val contestRepository: ContestRepository,
    private val clarificationRepository: ClarificationRepository,
    private val contestViewerAuthorizer: ContestViewerAuthorizer,
) : ListClarificationsUseCase {
    private val logger = SafeLogger(this::class)

    @Transactional(readOnly = true)
    override fun execute(command: ListClarificationsUseCase.Command): List<ClarificationResponseDTO> {
        logger.info("Listing clarifications of contest with id: ${command.contestId} before: ${command.before}")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member = contestViewerAuthorizer.authorize(contest)

        val clarifications =
            when (member?.type) {
                Member.Type.ROOT, Member.Type.ADMIN, Member.Type.JUDGE, Member.Type.AUDITOR ->
                    clarificationRepository.findPageByContestId(contest.id, command.before, Params.PAGE_SIZE)
                Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT ->
                    clarificationRepository.findPageByContestIdAndMemberIdOrIsPublic(
                        contest.id,
                        member.id,
                        command.before,
                        Params.PAGE_SIZE,
                    )
                Member.Type.STAFF, null ->
                    clarificationRepository.findPageByContestIdAndIsPublic(contest.id, command.before, Params.PAGE_SIZE)
            }

        return clarifications.map { it.toResponseDTO() }
    }
}

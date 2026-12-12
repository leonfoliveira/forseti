package com.forsetijudge.core.application.service.announcement

import com.forsetijudge.core.application.helper.ContestViewerAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.announcement.AnnouncementResponseDTO
import com.forsetijudge.core.port.dto.response.announcement.toResponseDTO
import com.forsetijudge.core.port.input.usecase.announcement.ListAnnouncementsUseCase
import com.forsetijudge.core.port.output.repository.AnnouncementRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ListAnnouncementsService(
    private val contestRepository: ContestRepository,
    private val announcementRepository: AnnouncementRepository,
    private val contestViewerAuthorizer: ContestViewerAuthorizer,
) : ListAnnouncementsUseCase {
    private val logger = SafeLogger(this::class)

    @Transactional(readOnly = true)
    override fun execute(command: ListAnnouncementsUseCase.Command): List<AnnouncementResponseDTO> {
        logger.info("Listing announcements of contest with id: ${command.contestId} before: ${command.before}")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        contestViewerAuthorizer.authorize(contest)

        return announcementRepository
            .findPageByContestId(contest.id, command.before, Params.PAGE_SIZE)
            .map { it.toResponseDTO() }
    }
}

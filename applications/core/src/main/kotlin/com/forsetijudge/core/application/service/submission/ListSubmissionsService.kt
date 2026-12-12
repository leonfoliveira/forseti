package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.ContestViewerAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.submission.SubmissionResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toResponseDTO
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ListSubmissionsService(
    private val contestRepository: ContestRepository,
    private val submissionRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val contestViewerAuthorizer: ContestViewerAuthorizer,
    private val dateTimeUtil: DateTimeUtil,
) : ListSubmissionsUseCase {
    private val logger = SafeLogger(this::class)

    @Transactional(readOnly = true)
    override fun execute(command: ListSubmissionsUseCase.Command): List<SubmissionResponseDTO> {
        logger.info("Listing submissions of contest with id: ${command.contestId} before: ${command.before}")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member = contestViewerAuthorizer.authorize(contest)
        val seesFrozenList = member == null || member.type in ContestViewerAuthorizer.CONTESTANT_TYPES

        val submissions =
            if (seesFrozenList && contest.isFrozen(dateTimeUtil.now())) {
                frozenSubmissionRepository
                    .findPageByContestId(contest.id, command.before, Params.PAGE_SIZE)
                    .map { it.unfreeze() }
            } else {
                submissionRepository.findPageByContestId(contest.id, command.before, Params.PAGE_SIZE)
            }

        return submissions.map { it.toResponseDTO() }
    }
}

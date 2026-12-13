package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.input.usecase.contest.AutoFreezeContestUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class AutoFreezeContestService(
    private val contestRepository: ContestRepository,
    private val submissionRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : AutoFreezeContestUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Auto Freezes the contest with the given ID, preventing further modifications or submissions.
     *
     * @param command The command containing the contest ID to be frozen.
     */
    @Transactional
    override fun execute(command: AutoFreezeContestUseCase.Command) {
        logger.info("Auto freezing contest with id: ${command.contestId}")

        val contest =
            // Locked so verdicts being saved finish deciding their frozen copy before the freeze (see lockForShare)
            contestRepository.findByIdForUpdate(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")

        if (contest.isFrozen(dateTimeUtil.now())) {
            logger.info("Contest with id: ${command.contestId} is already frozen. Skipping auto freeze.")
            return
        }
        // A schedule left behind by a force end or a removed freeze time must not freeze the contest
        if (contest.autoFreezeAt == null) {
            logger.info("Contest with id: ${command.contestId} no longer has an auto freeze time. Skipping auto freeze.")
            return
        }
        if (contest.hasEnded(dateTimeUtil.now())) {
            logger.info("Contest with id: ${command.contestId} has already ended. Skipping auto freeze.")
            return
        }

        val frozenSubmissions =
            submissionRepository
                .findAllByContestId(contest.id)
                .map { submission -> submission.freeze() }
        frozenSubmissionRepository.saveAll(frozenSubmissions)

        contest.frozenAt = dateTimeUtil.now()
        contestRepository.save(contest)
        businessEventPublisher.publish(ContestEvent.Frozen(contestId = contest.id))

        logger.info("Auto frozen contest with id: ${command.contestId}")
    }
}

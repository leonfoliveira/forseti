package com.forsetijudge.core.application.listener.balloon

import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.domain.entity.Balloon
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.BalloonEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.repository.BalloonRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Adds a balloon to the queue when a contestant gets a problem accepted for the first time.
 *
 * It runs after the verdict is committed, so a failure here never undoes the verdict. Two verdicts committed at the
 * same time for the same contestant and problem may both pass the check; the unique index on (member, problem) then
 * refuses the second balloon.
 */
@Component
@Suppress("unused")
class BalloonSubmissionUpdatedEventListener(
    private val submissionRepository: SubmissionRepository,
    private val balloonRepository: BalloonRepository,
    private val businessEventPublisher: BusinessEventPublisher,
) {
    private val logger = SafeLogger(this::class)

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun handle(event: SubmissionEvent.Updated) {
        val submission =
            submissionRepository.findById(event.submissionId)
                ?: throw NotFoundException("Submission with id ${event.submissionId} not found")

        if (!submission.contest.settings.isBalloonEnabled ||
            submission.member.type !in CONTESTANT_TYPES ||
            !submission.isAccepted() ||
            balloonRepository.existsByMemberIdAndProblemId(submission.member.id, submission.problem.id)
        ) {
            return
        }

        // Verdicts may arrive out of order: the balloon points to the earliest accepted submission.
        val firstAccepted =
            submissionRepository
                .findAllByMemberIdAndProblemId(submission.member.id, submission.problem.id)
                .filter { it.isAccepted() }
                .minWithOrNull(compareBy<Submission> { it.createdAt }.thenBy { it.id })
                ?: submission

        val balloon =
            balloonRepository.save(
                Balloon(
                    contest = submission.contest,
                    member = submission.member,
                    problem = submission.problem,
                    submission = firstAccepted,
                ),
            )
        businessEventPublisher.publish(BalloonEvent.Created(balloon.id))

        logger.info("Created balloon with id: ${balloon.id} for submission with id: ${firstAccepted.id}")
    }

    private fun Submission.isAccepted() = status == Submission.Status.JUDGED && answer == Submission.Answer.ACCEPTED

    private companion object {
        val CONTESTANT_TYPES = setOf(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT)
    }
}

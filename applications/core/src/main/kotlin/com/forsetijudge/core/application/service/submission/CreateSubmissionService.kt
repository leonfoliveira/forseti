package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.application.helper.MetricsCollector
import com.forsetijudge.core.application.helper.attachment.AttachmentCommiter
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.entity.freeze
import com.forsetijudge.core.domain.event.FrozenSubmissionEvent
import com.forsetijudge.core.domain.event.SubmissionEvent
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeResponseDTO
import com.forsetijudge.core.port.input.usecase.submission.CreateSubmissionUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import jakarta.validation.Valid
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.validation.annotation.Validated

@Service
@Validated
class CreateSubmissionService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val problemRepository: ProblemRepository,
    private val submissionRepository: SubmissionRepository,
    private val frozenSubmissionRepository: FrozenSubmissionRepository,
    private val attachmentCommiter: AttachmentCommiter,
    private val businessEventPublisher: BusinessEventPublisher,
    private val metricsCollector: MetricsCollector,
    private val dateTimeUtil: DateTimeUtil,
) : CreateSubmissionUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Creates a new submission for a member in a contest.
     *
     * @param command The command containing the details of the submission to be created.
     * @return The result of the submission creation, including the submission details and code.
     */
    @Transactional
    override fun execute(
        @Valid command: CreateSubmissionUseCase.Command,
    ): SubmissionWithCodeResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Creating submission for member with id: $contextMemberId and problem with id: ${command.problemId}")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest for member with id = $contextMemberId")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id = $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT)
            .requireContestActive(dateTimeUtil.now())
            .requireContestNotPaused()
            .throwIfErrors()

        val problem =
            problemRepository.findByIdAndContestId(command.problemId, command.contestId)
                ?: throw NotFoundException("Could not find problem with id = ${command.problemId} in contest")

        if (!contest.hasLanguage(command.language)) {
            throw ForbiddenException("Language ${command.language} is not allowed for this contest")
        }

        val code =
            attachmentCommiter.commit(
                attachmentId = command.code.id,
                contestId = command.contestId,
                context = Attachment.Context.SUBMISSION_CODE,
            )

        val submission =
            Submission(
                contest = contest,
                member = member,
                problem = problem,
                language = command.language,
                status = Submission.Status.JUDGING,
                code = code,
                createdAt = dateTimeUtil.now(),
                updatedAt = dateTimeUtil.now(),
            )
        submissionRepository.save(submission)
        businessEventPublisher.publish(SubmissionEvent.Created(submission.id))
        frozenSubmissionRepository.save(submission.freeze())
        businessEventPublisher.publish(FrozenSubmissionEvent.Created(submission.id))

        metricsCollector.incrementSubmissionsCreated(contest.id)

        return submission.toWithCodeResponseDTO()
    }
}

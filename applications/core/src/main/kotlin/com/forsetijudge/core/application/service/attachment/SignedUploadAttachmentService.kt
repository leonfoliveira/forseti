package com.forsetijudge.core.application.service.attachment

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.application.helper.attachment.auth.ExecutionOutputAuthorizationConfig
import com.forsetijudge.core.application.helper.attachment.auth.ProblemCheckerAuthorizationConfig
import com.forsetijudge.core.application.helper.attachment.auth.ProblemDescriptionAuthorizationConfig
import com.forsetijudge.core.application.helper.attachment.auth.ProblemTestCasesAuthorizationConfig
import com.forsetijudge.core.application.helper.attachment.auth.SubmissionCodeAuthorizationConfig
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.attachment.SignedUploadAttachmentResponseDTO
import com.forsetijudge.core.port.dto.response.attachment.toUploadSignedResponseDTO
import com.forsetijudge.core.port.input.usecase.attachment.SignedUploadAttachmentUseCase
import com.forsetijudge.core.port.output.bucket.AttachmentBucket
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.IdGenerator
import com.forsetijudge.core.util.SafeLogger
import jakarta.validation.Valid
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.validation.annotation.Validated

@Service
@Validated
class SignedUploadAttachmentService(
    private val attachmentRepository: AttachmentRepository,
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val attachmentBucket: AttachmentBucket,
    private val dateTimeUtil: DateTimeUtil,
) : SignedUploadAttachmentUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Creates an attachment with a signed upload URL for a contest.
     *
     * @param command The command containing the details of the attachment to be uploaded.
     * @return The uploaded attachment entity, including its ID and metadata.
     */
    @Transactional
    override fun execute(
        @Valid command: SignedUploadAttachmentUseCase.Command,
    ): SignedUploadAttachmentResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Creating attachment for contest with id = ${command.contestId} by member with id = $contextMemberId")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id = ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id = $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .throwIfErrors()

        val config =
            when (command.context) {
                Attachment.Context.PROBLEM_DESCRIPTION -> ProblemDescriptionAuthorizationConfig(dateTimeUtil.now())
                Attachment.Context.PROBLEM_TEST_CASES -> ProblemTestCasesAuthorizationConfig()
                Attachment.Context.SUBMISSION_CODE -> SubmissionCodeAuthorizationConfig(dateTimeUtil.now())
                Attachment.Context.EXECUTION_OUTPUT -> ExecutionOutputAuthorizationConfig()
                Attachment.Context.PROBLEM_CHECKER -> ProblemCheckerAuthorizationConfig()
            }
        config.authorizeUpload(contest, member)

        val id = IdGenerator.getUUID()
        val attachment =
            Attachment(
                id = id,
                contest = contest,
                member = member,
                filename = command.filename ?: id.toString(),
                contentType = command.contentType,
                context = command.context,
                createdAt = dateTimeUtil.now(),
                updatedAt = dateTimeUtil.now(),
            )
        attachmentRepository.save(attachment)
        val uploadUrl = attachmentBucket.getUploadUrl(attachment, command.size)

        logger.info("Attachment created successfully with id = ${attachment.id}")
        return attachment.toUploadSignedResponseDTO(uploadUrl)
    }
}

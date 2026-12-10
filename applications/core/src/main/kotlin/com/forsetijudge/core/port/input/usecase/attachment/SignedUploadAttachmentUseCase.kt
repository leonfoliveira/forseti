package com.forsetijudge.core.port.input.usecase.attachment

import com.fasterxml.jackson.annotation.JsonIgnore
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.port.dto.response.attachment.SignedUploadAttachmentResponseDTO
import jakarta.validation.Valid
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.util.UUID

interface SignedUploadAttachmentUseCase {
    /**
     * Creates an attachment with a signed upload URL for a contest.
     *
     * @param command The command containing the details of the attachment to be uploaded.
     * @return A response DTO containing the signed upload URL and other relevant information.
     */
    fun execute(
        @Valid command: Command,
    ): SignedUploadAttachmentResponseDTO

    /**
     * Command class for creating an attachment with a signed upload URL for a contest.
     *
     * @param contestId The ID of the contest to which the attachment belongs.
     * @param filename The original filename of the attachment (nullable).
     * @param contentType The MIME type of the attachment (nullable).
     * @param context The context of the attachment, indicating its purpose or usage.
     * @param size The exact size in bytes of the file to be uploaded. It is signed into the upload URL, so storage
     *             rejects any upload of a different size.
     */
    class Command(
        val contestId: UUID,
        @field:NotBlank(message = "'filename' must not be blank")
        @field:Size(
            max = Params.ATTACHMENT_FILENAME_MAX_LENGTH,
            message = "'filename' must be at most {max} characters long",
        )
        val filename: String?,
        @field:Pattern(
            regexp = Params.ATTACHMENT_CONTENT_TYPE_PATTERN,
            message = "'contentType' must be a valid MIME type",
        )
        @field:Size(
            max = Params.ATTACHMENT_CONTENT_TYPE_MAX_LENGTH,
            message = "'contentType' must be at most {max} characters long",
        )
        val contentType: String,
        val context: Attachment.Context,
        @field:Min(0, message = "'size' must not be negative")
        @field:Max(Params.ATTACHMENT_MAX_SIZE_BYTES, message = "'size' must be at most {value} bytes")
        val size: Long,
    ) {
        @get:JsonIgnore
        @get:AssertTrue(
            message =
                "'contentType' must be '${Params.ATTACHMENT_CONTEXT_PROBLEM_DESCRIPTION_CONTENT_TYPE}' " +
                    "for PROBLEM_DESCRIPTION attachments",
        )
        val isProblemDescriptionContentTypeValid: Boolean
            get() {
                return context != Attachment.Context.PROBLEM_DESCRIPTION ||
                    contentType == Params.ATTACHMENT_CONTEXT_PROBLEM_DESCRIPTION_CONTENT_TYPE
            }

        @get:JsonIgnore
        @get:AssertTrue(
            message =
                "'contentType' must be '${Params.ATTACHMENT_CONTEXT_PROBLEM_TEST_CASES_CONTENT_TYPE}' " +
                    "for PROBLEM_TEST_CASES attachments",
        )
        val isProblemTestCaseContentTypeValid: Boolean
            get() {
                return context != Attachment.Context.PROBLEM_TEST_CASES ||
                    contentType == Params.ATTACHMENT_CONTEXT_PROBLEM_TEST_CASES_CONTENT_TYPE
            }

        @get:JsonIgnore
        @get:AssertTrue(
            message =
                "'contentType' must start with '${Params.ATTACHMENT_CONTEXT_SUBMISSION_CODE_CONTENT_TYPE_PREFIX}'" +
                    " for SUBMISSION_CODE attachments",
        )
        val isSubmissionCodeContentTypeValid: Boolean
            get() {
                return context != Attachment.Context.SUBMISSION_CODE ||
                    contentType.startsWith(Params.ATTACHMENT_CONTEXT_SUBMISSION_CODE_CONTENT_TYPE_PREFIX)
            }

        @get:JsonIgnore
        @get:AssertTrue(
            message =
                "'contentType' must start with '${Params.ATTACHMENT_CONTEXT_PROBLEM_CHECKER_CONTENT_TYPE_PREFIX}'" +
                    " for PROBLEM_CHECKER attachments",
        )
        val isProblemCheckerContentTypeValid: Boolean
            get() {
                return context != Attachment.Context.PROBLEM_CHECKER ||
                    contentType.startsWith(Params.ATTACHMENT_CONTEXT_PROBLEM_CHECKER_CONTENT_TYPE_PREFIX)
            }
    }
}

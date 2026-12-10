package com.forsetijudge.core.port.input.usecase.attachment

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertValid
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertViolations
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import java.util.UUID

class SignedUploadAttachmentUseCaseCommandTest {
    private fun command(
        filename: String? = "file.txt",
        contentType: String = "text/plain",
        context: Attachment.Context = Attachment.Context.SUBMISSION_CODE,
        size: Long = 1,
    ) = SignedUploadAttachmentUseCase.Command(
        contestId = UUID.randomUUID(),
        filename = filename,
        contentType = contentType,
        context = context,
        size = size,
    )

    @ParameterizedTest
    @CsvSource("0", "${Params.ATTACHMENT_MAX_SIZE_BYTES}")
    fun `should accept sizes up to the maximum`(size: Long) {
        assertValid(command(size = size))
    }

    @Test
    fun `should reject negative size`() {
        assertViolations(command(size = -1), "'size' must not be negative")
    }

    @Test
    fun `should reject size above the maximum`() {
        assertViolations(
            command(size = Params.ATTACHMENT_MAX_SIZE_BYTES + 1),
            "'size' must be at most ${Params.ATTACHMENT_MAX_SIZE_BYTES} bytes",
        )
    }

    @ParameterizedTest
    @CsvSource(
        "PROBLEM_DESCRIPTION, application/pdf",
        "PROBLEM_TEST_CASES, application/zip",
        "SUBMISSION_CODE, text/x-c++src",
        "EXECUTION_OUTPUT, application/json",
        "PROBLEM_CHECKER, text/x-python",
    )
    fun `should accept a valid content type for each context`(
        context: Attachment.Context,
        contentType: String,
    ) {
        assertValid(command(contentType = contentType, context = context))
    }

    @Test
    fun `should reject null filename`() {
        assertViolations(command(filename = null), "'filename' must not be blank")
    }

    @Test
    fun `should reject blank filename`() {
        assertViolations(command(filename = "  "), "'filename' must not be blank")
    }

    @Test
    fun `should accept filename with maximum length`() {
        assertValid(command(filename = "a".repeat(Params.ATTACHMENT_FILENAME_MAX_LENGTH)))
    }

    @Test
    fun `should reject filename longer than maximum length`() {
        assertViolations(
            command(filename = "a".repeat(Params.ATTACHMENT_FILENAME_MAX_LENGTH + 1)),
            "'filename' must be at most ${Params.ATTACHMENT_FILENAME_MAX_LENGTH} characters long",
        )
    }

    @ParameterizedTest
    @CsvSource("plain", "text/plain/extra", "/plain", "text/")
    fun `should reject content type that is not a valid MIME type`(contentType: String) {
        assertViolations(
            command(contentType = contentType, context = Attachment.Context.EXECUTION_OUTPUT),
            "'contentType' must be a valid MIME type",
        )
    }

    @Test
    fun `should reject content type longer than maximum length`() {
        val contentType = "text/" + "a".repeat(Params.ATTACHMENT_CONTENT_TYPE_MAX_LENGTH)

        assertViolations(
            command(contentType = contentType),
            "'contentType' must be at most ${Params.ATTACHMENT_CONTENT_TYPE_MAX_LENGTH} characters long",
        )
    }

    @Test
    fun `should reject non pdf content type for problem description`() {
        assertViolations(
            command(contentType = "text/plain", context = Attachment.Context.PROBLEM_DESCRIPTION),
            "'contentType' must be 'application/pdf' for PROBLEM_DESCRIPTION attachments",
        )
    }

    @Test
    fun `should reject non zip content type for problem test cases`() {
        assertViolations(
            command(contentType = "text/csv", context = Attachment.Context.PROBLEM_TEST_CASES),
            "'contentType' must be 'application/zip' for PROBLEM_TEST_CASES attachments",
        )
    }

    @Test
    fun `should reject non text content type for submission code`() {
        assertViolations(
            command(contentType = "application/pdf", context = Attachment.Context.SUBMISSION_CODE),
            "'contentType' must start with 'text/' for SUBMISSION_CODE attachments",
        )
    }

    @Test
    fun `should reject non text content type for problem checker`() {
        assertViolations(
            command(contentType = "application/zip", context = Attachment.Context.PROBLEM_CHECKER),
            "'contentType' must start with 'text/' for PROBLEM_CHECKER attachments",
        )
    }
}

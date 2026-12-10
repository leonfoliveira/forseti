package com.forsetijudge.core.application.helper.problem

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.exception.BusinessException
import com.forsetijudge.core.port.output.bucket.AttachmentBucket
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.CodingErrorAction
import java.util.zip.ZipException
import java.util.zip.ZipInputStream

@Component
class TestCasesValidator(
    private val attachmentBucket: AttachmentBucket,
) {
    private val logger = SafeLogger(this::class)

    companion object {
        private val ENTRY_PATTERN = Regex("^([^/\\\\]+)\\.(in|ans)$")
        private val INPUT_ONLY_ENTRY_PATTERN = Regex("^([^/\\\\]+)\\.(in)$")
        private const val INPUT_EXTENSION = "in"
        private const val ANSWER_EXTENSION = "ans"
        private const val MAX_LISTED_NAMES = 5
    }

    /**
     * Validates the test cases attachment.
     * The attachment must be a zip whose entries are all `<name>.in` / `<name>.ans` pairs at its root (only `<name>.in`
     * files for the [Problem.CheckerType.CUSTOM] checker, which has no expected outputs), with non-empty UTF-8 text
     * content, at most [Params.PROBLEM_TEST_CASES_MAX_COUNT] test cases and at most
     * [Params.PROBLEM_TEST_CASES_MAX_UNCOMPRESSED_BYTES] uncompressed bytes.
     *
     * @param testCases The attachment to validate.
     * @param checkerType The checker of the problem the test cases belong to.
     * @throws BusinessException if the attachment is not valid.
     */
    fun validate(
        testCases: Attachment,
        checkerType: Problem.CheckerType,
    ) {
        logger.info("Validating test cases attachment with id: ${testCases.id}")

        if (testCases.contentType != Params.ATTACHMENT_CONTEXT_PROBLEM_TEST_CASES_CONTENT_TYPE) {
            throw BusinessException("Test cases file must be a zip file")
        }

        val files = readEntries(attachmentBucket.download(testCases))
        if (files.isEmpty()) {
            throw BusinessException("Test cases file is empty")
        }

        val requiresAnswers = checkerType != Problem.CheckerType.CUSTOM
        val pattern = if (requiresAnswers) ENTRY_PATTERN else INPUT_ONLY_ENTRY_PATTERN
        val invalidEntries = files.keys.filter { !pattern.matches(it) }
        if (invalidEntries.isNotEmpty()) {
            val expected = if (requiresAnswers) "" else " (the CUSTOM checker takes only .in files)"
            throw BusinessException("Test cases file has unexpected entries$expected: ${list(invalidEntries)}")
        }

        val extensionsByName =
            files.keys.groupBy(
                { pattern.matchEntire(it)!!.groupValues[1] },
                { pattern.matchEntire(it)!!.groupValues[2] },
            )
        if (requiresAnswers) {
            val incompleteNames =
                extensionsByName
                    .filterValues { !it.contains(INPUT_EXTENSION) || !it.contains(ANSWER_EXTENSION) }
                    .keys
                    .sorted()
            if (incompleteNames.isNotEmpty()) {
                throw BusinessException("Test cases do not have both .in and .ans files: ${list(incompleteNames)}")
            }
        }

        if (extensionsByName.size > Params.PROBLEM_TEST_CASES_MAX_COUNT) {
            throw BusinessException("Test cases file must have at most ${Params.PROBLEM_TEST_CASES_MAX_COUNT} test cases")
        }

        val emptyFiles = files.filterValues { it.isEmpty() }.keys.sorted()
        if (emptyFiles.isNotEmpty()) {
            throw BusinessException("Test cases files must not be empty: ${list(emptyFiles)}")
        }

        val nonTextFiles = files.filterValues { !isText(it) }.keys.sorted()
        if (nonTextFiles.isNotEmpty()) {
            throw BusinessException("Test cases files must be UTF-8 text: ${list(nonTextFiles)}")
        }

        logger.info("Finished validating test cases attachment")
    }

    /**
     * Reads every entry of the zip, counting the bytes actually inflated so that headers cannot hide a zip bomb.
     * Directory entries are kept, with a trailing slash, so that they are reported as unexpected entries.
     */
    private fun readEntries(bytes: ByteArray): Map<String, ByteArray> {
        val files = linkedMapOf<String, ByteArray>()
        val duplicates = mutableListOf<String>()
        var totalBytes = 0L
        try {
            ZipInputStream(ByteArrayInputStream(bytes)).use { zip ->
                val buffer = ByteArray(8192)
                while (true) {
                    val entry = zip.nextEntry ?: break
                    val content = ByteArrayOutputStream()
                    while (true) {
                        val read = zip.read(buffer)
                        if (read < 0) break
                        totalBytes += read
                        if (totalBytes > Params.PROBLEM_TEST_CASES_MAX_UNCOMPRESSED_BYTES) {
                            throw BusinessException(
                                "Test cases file must have at most " +
                                    "${Params.PROBLEM_TEST_CASES_MAX_UNCOMPRESSED_BYTES} bytes when uncompressed",
                            )
                        }
                        content.write(buffer, 0, read)
                    }
                    if (files.containsKey(entry.name)) {
                        duplicates.add(entry.name)
                    }
                    files[entry.name] = content.toByteArray()
                }
            }
        } catch (ex: ZipException) {
            throw BusinessException("Test cases file is not a valid zip file")
        }
        if (duplicates.isNotEmpty()) {
            throw BusinessException("Test cases file has duplicated entries: ${list(duplicates)}")
        }
        return files
    }

    private fun isText(content: ByteArray): Boolean {
        if (content.contains(0)) {
            return false
        }
        return try {
            Charsets.UTF_8
                .newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(content))
            true
        } catch (ex: CharacterCodingException) {
            false
        }
    }

    private fun list(names: List<String>): String {
        val listed = names.take(MAX_LISTED_NAMES).joinToString(", ")
        return if (names.size > MAX_LISTED_NAMES) "$listed, ..." else listed
    }
}

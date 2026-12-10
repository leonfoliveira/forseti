package com.forsetijudge.core.application.helper.problem

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.exception.BusinessException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.output.bucket.AttachmentBucket
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class TestCasesValidatorTest {
    private val attachmentBucket = mock<AttachmentBucket>()
    private val testCasesValidator = TestCasesValidator(attachmentBucket)

    private val testCases = MockEntityFactory.attachment(contentType = "application/zip")

    private fun zip(entries: List<Pair<String, ByteArray>>): ByteArray {
        val output = ByteArrayOutputStream()
        ZipOutputStream(output).use { zip ->
            entries.forEach { (name, content) ->
                zip.putNextEntry(ZipEntry(name))
                zip.write(content)
                zip.closeEntry()
            }
        }
        return output.toByteArray()
    }

    private fun zip(vararg entries: Pair<String, String>): ByteArray = zip(entries.map { it.first to it.second.toByteArray() })

    private fun assertInvalid(
        content: ByteArray,
        message: String,
        checkerType: Problem.CheckerType = Problem.CheckerType.TOKENS,
    ) {
        whenever(attachmentBucket.download(testCases)).thenReturn(content)

        val exception =
            assertThrows(BusinessException::class.java) {
                testCasesValidator.validate(testCases, checkerType)
            }
        assertEquals(message, exception.message)
    }

    @Test
    fun `should throw BusinessException when test cases file is not a zip file`() {
        val invalidTestCases = MockEntityFactory.attachment(contentType = "text/csv")

        val exception =
            assertThrows(BusinessException::class.java) {
                testCasesValidator.validate(invalidTestCases, Problem.CheckerType.TOKENS)
            }
        assertEquals("Test cases file must be a zip file", exception.message)
    }

    @Test
    fun `should throw BusinessException when test cases file has no entries`() {
        assertInvalid(zip(), "Test cases file is empty")
    }

    @Test
    fun `should throw BusinessException when test cases content is not a zip`() {
        assertInvalid("1,2\n".toByteArray(), "Test cases file is empty")
    }

    @Test
    fun `should throw BusinessException when test cases zip is corrupted`() {
        val content = zip("1.in" to "1".repeat(1000), "1.ans" to "2")
        content[40] = (content[40] + 1).toByte()
        content[41] = (content[41] + 1).toByte()

        assertInvalid(content, "Test cases file is not a valid zip file")
    }

    @Test
    fun `should throw BusinessException when test cases file has unexpected entries`() {
        assertInvalid(
            zip("1.in" to "1", "1.ans" to "2", "notes.txt" to "x", "dir/" to "", "dir/2.in" to "1", ".in" to "1"),
            "Test cases file has unexpected entries: notes.txt, dir/, dir/2.in, .in",
        )
    }

    @Test
    fun `should list at most five names`() {
        val entries = (1..7).map { "extra$it.txt" to "x" }.toTypedArray()

        assertInvalid(
            zip(*entries),
            "Test cases file has unexpected entries: extra1.txt, extra2.txt, extra3.txt, extra4.txt, extra5.txt, ...",
        )
    }

    @Test
    fun `should throw BusinessException when test cases file has duplicated entries`() {
        // ZipOutputStream refuses duplicates, so an entry is renamed afterwards to a name of the same length.
        val content =
            zip("1.in" to "1", "1.ix" to "1", "1.ans" to "1")
                .toString(Charsets.ISO_8859_1)
                .replace("1.ix", "1.in")
                .toByteArray(Charsets.ISO_8859_1)

        assertInvalid(content, "Test cases file has duplicated entries: 1.in")
    }

    @Test
    fun `should throw BusinessException when test cases are not complete pairs`() {
        assertInvalid(
            zip("2.in" to "1", "1.ans" to "2", "3.in" to "1", "3.ans" to "2"),
            "Test cases do not have both .in and .ans files: 1, 2",
        )
    }

    @Test
    fun `should throw BusinessException when test cases file has more test cases than the limit`() {
        val entries =
            (1..Params.PROBLEM_TEST_CASES_MAX_COUNT + 1)
                .flatMap { listOf("$it.in" to "1", "$it.ans" to "2") }
                .toTypedArray()

        assertInvalid(
            zip(*entries),
            "Test cases file must have at most ${Params.PROBLEM_TEST_CASES_MAX_COUNT} test cases",
        )
    }

    @Test
    fun `should throw BusinessException when test case files are empty`() {
        assertInvalid(
            zip("1.in" to "", "1.ans" to "2", "2.in" to "1", "2.ans" to ""),
            "Test cases files must not be empty: 1.in, 2.ans",
        )
    }

    @Test
    fun `should throw BusinessException when test case files are not UTF-8 text`() {
        assertInvalid(
            zip(
                listOf(
                    "1.in" to byteArrayOf(0xff.toByte(), 0xfe.toByte()),
                    "1.ans" to "a\u0000b".toByteArray(),
                    "2.in" to "1".toByteArray(),
                    "2.ans" to "é".toByteArray(),
                ),
            ),
            "Test cases files must be UTF-8 text: 1.ans, 1.in",
        )
    }

    @Test
    fun `should throw BusinessException when test cases are too large when uncompressed`() {
        val half = ByteArray((Params.PROBLEM_TEST_CASES_MAX_UNCOMPRESSED_BYTES / 2).toInt()) { 'a'.code.toByte() }

        assertInvalid(
            zip(listOf("1.in" to half, "1.ans" to half, "2.in" to "1".toByteArray())),
            "Test cases file must have at most ${Params.PROBLEM_TEST_CASES_MAX_UNCOMPRESSED_BYTES} bytes when uncompressed",
        )
    }

    @Test
    fun `should not throw exception when test cases are at the uncompressed limit`() {
        val half = ByteArray((Params.PROBLEM_TEST_CASES_MAX_UNCOMPRESSED_BYTES / 2).toInt()) { 'a'.code.toByte() }
        whenever(attachmentBucket.download(testCases)).thenReturn(zip(listOf("1.in" to half, "1.ans" to half)))

        assertDoesNotThrow {
            testCasesValidator.validate(testCases, Problem.CheckerType.TOKENS)
        }
    }

    @Test
    fun `should not throw exception when test cases have exactly the limit`() {
        val entries =
            (1..Params.PROBLEM_TEST_CASES_MAX_COUNT)
                .flatMap { listOf("$it.in" to "1", "$it.ans" to "2") }
                .toTypedArray()
        whenever(attachmentBucket.download(testCases)).thenReturn(zip(*entries))

        assertDoesNotThrow {
            testCasesValidator.validate(testCases, Problem.CheckerType.TOKENS)
        }
    }

    @Test
    fun `should not throw exception when test cases are valid`() {
        whenever(attachmentBucket.download(testCases)).thenReturn(
            zip("1.in" to "1 2\n", "1.ans" to "3\n", "case 10.in" to "é\r\n", "case 10.ans" to "x"),
        )

        assertDoesNotThrow {
            testCasesValidator.validate(testCases, Problem.CheckerType.TOKENS)
        }
    }

    @Test
    fun `should not throw exception when CUSTOM test cases have only input files`() {
        whenever(attachmentBucket.download(testCases)).thenReturn(zip("1.in" to "1 2\n", "case 10.in" to "3\n"))

        assertDoesNotThrow {
            testCasesValidator.validate(testCases, Problem.CheckerType.CUSTOM)
        }
    }

    @Test
    fun `should throw BusinessException when CUSTOM test cases have answer files`() {
        assertInvalid(
            zip("1.in" to "1", "1.ans" to "2"),
            "Test cases file has unexpected entries (the CUSTOM checker takes only .in files): 1.ans",
            Problem.CheckerType.CUSTOM,
        )
    }

    @Test
    fun `should throw BusinessException when CUSTOM test cases exceed the limit`() {
        val entries = (0..Params.PROBLEM_TEST_CASES_MAX_COUNT).map { "$it.in" to "1" }.toTypedArray()

        assertInvalid(
            zip(*entries),
            "Test cases file must have at most ${Params.PROBLEM_TEST_CASES_MAX_COUNT} test cases",
            Problem.CheckerType.CUSTOM,
        )
    }

    @Test
    fun `should throw BusinessException when FLOAT test cases have only input files`() {
        assertInvalid(
            zip("1.in" to "1"),
            "Test cases do not have both .in and .ans files: 1",
            Problem.CheckerType.FLOAT,
        )
    }
}

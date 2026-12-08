package com.forsetijudge.core.application.helper.problem

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.exception.BusinessException
import com.forsetijudge.core.port.output.bucket.AttachmentBucket
import com.forsetijudge.core.util.SafeLogger
import com.opencsv.CSVReader
import org.springframework.stereotype.Component
import java.io.ByteArrayInputStream
import java.io.InputStreamReader

@Component
class TestCasesValidator(
    private val attachmentBucket: AttachmentBucket,
) {
    private val logger = SafeLogger(this::class)

    /**
     * Validates the test cases attachment.
     * The attachment must be a CSV file with exactly two columns, input and output, and at most
     * [Params.PROBLEM_TEST_CASES_MAX_COUNT] rows.
     *
     * @param testCases The attachment to validate.
     * @throws BusinessException if the attachment is not valid.
     */
    fun validate(testCases: Attachment) {
        logger.info("Validating test cases attachment with id: ${testCases.id}")

        if (testCases.contentType != "text/csv") {
            throw BusinessException("Test cases file must be a CSV file")
        }

        val bytes = attachmentBucket.download(testCases)
        val csvReader = CSVReader(InputStreamReader(ByteArrayInputStream(bytes)))
        val rows = csvReader.readAll()

        if (rows.isEmpty()) {
            throw BusinessException("Test cases file is empty")
        }

        if (rows.size > Params.PROBLEM_TEST_CASES_MAX_COUNT) {
            throw BusinessException("Test cases file must have at most ${Params.PROBLEM_TEST_CASES_MAX_COUNT} test cases")
        }

        rows.forEachIndexed { index, row ->
            if (row.size != 2) {
                throw BusinessException("Test case #${index + 1} does not have exactly input and output columns")
            }
        }

        logger.info("Finished validating test cases attachment")
    }
}

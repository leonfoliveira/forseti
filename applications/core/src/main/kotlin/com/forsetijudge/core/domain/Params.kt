package com.forsetijudge.core.domain

class Params {
    companion object {
        const val ANNOUNCEMENT_TEXT_MAX_LENGTH = 500
        const val ATTACHMENT_FILENAME_MAX_LENGTH = 255
        const val ATTACHMENT_MAX_SIZE_BYTES = 10L * 1024 * 1024

        // An attachment must be committed within this time of its last update; the daily cleanup of the functions
        // application deletes older uncommitted ones
        const val ATTACHMENT_COMMIT_WINDOW_SECONDS = 60L * 60
        const val ATTACHMENT_CONTENT_TYPE_PATTERN = "[^/]+/[^/]+"
        const val ATTACHMENT_CONTENT_TYPE_MAX_LENGTH = 30
        const val ATTACHMENT_CONTEXT_PROBLEM_DESCRIPTION_CONTENT_TYPE = "application/pdf"
        const val ATTACHMENT_CONTEXT_PROBLEM_TEST_CASES_CONTENT_TYPE = "application/zip"
        const val ATTACHMENT_CONTEXT_EXECUTION_OUTPUT_CONTENT_TYPE = "application/zip"
        const val ATTACHMENT_CONTEXT_SUBMISSION_CODE_CONTENT_TYPE_PREFIX = "text/"
        const val ATTACHMENT_CONTEXT_PROBLEM_CHECKER_CONTENT_TYPE_PREFIX = "text/"
        const val CLARIFICATION_TEXT_MAX_LENGTH = 500
        const val CLARIFICATION_ANSWER_TEXT_MAX_LENGTH = 500
        const val CONTEST_SLUG_MAX_LENGTH = 30
        const val CONTEST_SLUG_PATTERN = "^[a-zA-Z0-9_-]+$"
        val CONTEST_FORBIDDEN_SLUGS = setOf("assets", "error", "locales", "public")
        const val CONTEST_TITLE_MAX_LENGTH = 200
        const val CONTEST_LANGUAGES_MIN_LENGTH = 1
        const val CONTEST_IP_CIDR_PATTERN =
            "^(([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])\\.){3}" +
                "([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])/([0-9]|[1-2][0-9]|3[0-2])$"
        const val MEMBER_NAME_MAX_LENGTH = 50
        const val MEMBER_LOGIN_MAX_LENGTH = 30
        const val MEMBER_LOGIN_PATTERN = "^[a-zA-Z0-9_-]+$"
        const val MEMBER_PASSWORD_MAX_LENGTH = 30
        const val MEMBER_IP_PATTERN =
            "^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)" +
                "\\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$"
        const val CONTEST_MEMBERS_MAX_COUNT = 500
        const val CONTEST_PROBLEMS_MAX_COUNT = 20
        const val PROBLEM_COLOR_PATTERN = "^#[0-9a-fA-F]{6}$"
        const val PROBLEM_TITLE_MAX_LENGTH = 200
        const val PROBLEM_TIME_LIMIT_MAX_MS = 10_000L
        const val PROBLEM_MEMORY_LIMIT_MAX_MB = 1024L
        const val PROBLEM_TEST_CASES_MAX_COUNT = 100
        const val PROBLEM_TEST_CASES_MAX_UNCOMPRESSED_BYTES = 64L * 1024 * 1024
        const val PROBLEM_FLOAT_TOLERANCE_MAX = 1.0

        /**
         * Number of items in each page of the submission, announcement, clarification and print request lists.
         */
        const val PAGE_SIZE = 50
    }
}

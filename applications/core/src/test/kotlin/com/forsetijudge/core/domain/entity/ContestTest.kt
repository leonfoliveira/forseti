package com.forsetijudge.core.domain.entity

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertNotNull
import org.junit.jupiter.api.assertNull
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.mockito.Mockito.mockStatic
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class ContestTest {
    private val now = OffsetDateTime.now()

    @Test
    fun `should create a contest with valid parameters`() {
        mockStatic(OffsetDateTime::class.java).use { mockedStatic ->
            mockedStatic.whenever(OffsetDateTime::now).thenReturn(now)

            val contest =
                Contest(
                    slug = "test-contest",
                    title = "Test Contest",
                    languages = listOf(Submission.Language.JAVA_21),
                    startAt = now,
                    endAt = now.plusHours(2),
                    autoFreezeAt = now.plusHours(1),
                    ipCIDRs = listOf("0.0.0.0/0"),
                    settings =
                        Contest.Settings(
                            autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                            isClarificationEnabled = true,
                            isPrintRequestEnabled = true,
                            isBalloonEnabled = true,
                            isSpectatorEnabled = true,
                        ),
                )

            assertNotNull(contest.id)
            assertEquals(now, contest.createdAt)
            assertEquals(now, contest.updatedAt)
            assertNull(contest.deletedAt)
            assertEquals(1L, contest.version)
            assertEquals("test-contest", contest.slug)
            assertEquals("Test Contest", contest.title)
            assertEquals(listOf(Submission.Language.JAVA_21), contest.languages)
            assertEquals(now, contest.startAt)
            assertEquals(now.plusHours(2), contest.endAt)
            assertEquals(now.plusHours(1), contest.autoFreezeAt)
            assertEquals(listOf("0.0.0.0/0"), contest.ipCIDRs)
            assertEquals(
                Contest.Settings(
                    autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                    isClarificationEnabled = true,
                    isPrintRequestEnabled = true,
                    isBalloonEnabled = true,
                    isSpectatorEnabled = true,
                ),
                contest.settings,
            )
        }
    }

    @ParameterizedTest
    @CsvSource(
        "JAVA_21, true",
        "CPP_17, false",
    )
    fun `should return correct value for hasLanguage`(
        language: Submission.Language,
        expected: Boolean,
    ) {
        val contest =
            Contest(
                slug = "test-contest",
                title = "Test Contest",
                languages = listOf(Submission.Language.JAVA_21),
                startAt = now,
                endAt = now.plusHours(2),
            )

        assertEquals(expected, contest.hasLanguage(language))
    }

    private fun contestBetween(
        startAt: OffsetDateTime,
        endAt: OffsetDateTime,
        frozenAt: OffsetDateTime? = null,
    ) = Contest(
        slug = "test-contest",
        title = "Test Contest",
        languages = listOf(Submission.Language.JAVA_21),
        startAt = startAt,
        endAt = endAt,
    ).also { it.frozenAt = frozenAt }

    @ParameterizedTest
    @CsvSource(
        "2024-01-01T11:00:00Z, true",
        "2024-01-01T10:00:00Z, true",
        "2024-01-01T09:59:59.999Z, false",
    )
    fun `should return correct value for hasStarted`(
        now: OffsetDateTime,
        expected: Boolean,
    ) {
        val contest = contestBetween(START_AT, END_AT)

        assertEquals(expected, contest.hasStarted(now))
    }

    @ParameterizedTest
    @CsvSource(
        "2024-01-01T11:00:00Z, false",
        "2024-01-01T09:00:00Z, false",
        "2024-01-01T12:00:00Z, true",
        "2024-01-01T13:00:00Z, true",
    )
    fun `should return correct value for hasEnded`(
        now: OffsetDateTime,
        expected: Boolean,
    ) {
        val contest = contestBetween(START_AT, END_AT)

        assertEquals(expected, contest.hasEnded(now))
    }

    @ParameterizedTest
    @CsvSource(
        "2024-01-01T11:00:00Z, true",
        "2024-01-01T10:00:00Z, true",
        "2024-01-01T11:59:59.999Z, true",
        "2024-01-01T12:00:00Z, false",
        "2024-01-01T09:00:00Z, false",
        "2024-01-01T09:59:59.999Z, false",
    )
    fun `should return correct value for isActive`(
        now: OffsetDateTime,
        expected: Boolean,
    ) {
        val contest = contestBetween(START_AT, END_AT)

        assertEquals(expected, contest.isActive(now))
    }

    @ParameterizedTest
    @CsvSource(
        "2024-01-01T11:00:00Z",
        "2024-01-01T12:00:00Z",
        "2024-01-01T13:00:00Z",
    )
    fun `should not have ended while paused, even past endAt`(now: OffsetDateTime) {
        val contest = contestBetween(START_AT, END_AT)
        contest.pausedAt = OffsetDateTime.parse("2024-01-01T11:00:00Z")

        assertEquals(false, contest.hasEnded(now))
        assertEquals(true, contest.isActive(now))
    }

    @Test
    fun `should return whether the contest is paused`() {
        val contest = contestBetween(START_AT, END_AT)
        assertEquals(false, contest.isPaused())

        contest.pausedAt = OffsetDateTime.parse("2024-01-01T11:00:00Z")
        assertEquals(true, contest.isPaused())
    }

    @ParameterizedTest
    @CsvSource(
        ", 2024-01-01T11:00:00Z, false",
        "2024-01-01T11:00:00Z, 2024-01-01T10:59:59.999Z, false",
        "2024-01-01T11:00:00Z, 2024-01-01T11:00:00Z, true",
        "2024-01-01T11:00:00Z, 2024-01-01T13:00:00Z, true",
    )
    fun `should return correct value for isFrozen`(
        frozenAt: OffsetDateTime?,
        now: OffsetDateTime,
        expected: Boolean,
    ) {
        val contest = contestBetween(START_AT, END_AT, frozenAt)

        assertEquals(expected, contest.isFrozen(now))
    }

    @ParameterizedTest
    @CsvSource(
        "ENABLED, true",
        "RECOMMEND_AC_WA, true",
        "RECOMMEND_ALL, true",
        "DISABLED, false",
    )
    fun `should return whether the autojudge is enabled`(
        mode: Contest.AutoJudgeMode,
        expected: Boolean,
    ) {
        val contest = buildContest(mode)

        assertEquals(expected, contest.isAutoJudgeEnabled())
    }

    @ParameterizedTest
    @CsvSource(
        "ENABLED, ACCEPTED, false",
        "ENABLED, WRONG_ANSWER, false",
        "DISABLED, ACCEPTED, false",
        "RECOMMEND_AC_WA, ACCEPTED, true",
        "RECOMMEND_AC_WA, WRONG_ANSWER, true",
        "RECOMMEND_AC_WA, COMPILATION_ERROR, false",
        "RECOMMEND_AC_WA, RUNTIME_ERROR, false",
        "RECOMMEND_AC_WA, TIME_LIMIT_EXCEEDED, false",
        "RECOMMEND_AC_WA, MEMORY_LIMIT_EXCEEDED, false",
        "RECOMMEND_ALL, ACCEPTED, true",
        "RECOMMEND_ALL, COMPILATION_ERROR, true",
        "RECOMMEND_ALL, MEMORY_LIMIT_EXCEEDED, true",
    )
    fun `should return whether an autojudge answer is a recommendation`(
        mode: Contest.AutoJudgeMode,
        answer: Submission.Answer,
        expected: Boolean,
    ) {
        val contest = buildContest(mode)

        assertEquals(expected, contest.isAutoJudgeRecommendation(answer))
    }

    private fun buildContest(mode: Contest.AutoJudgeMode) =
        Contest(
            slug = "test-contest",
            title = "Test Contest",
            languages = listOf(Submission.Language.JAVA_21),
            startAt = START_AT,
            endAt = END_AT,
            settings = Contest.Settings(autoJudgeMode = mode),
        )

    companion object {
        private val START_AT = OffsetDateTime.parse("2024-01-01T10:00:00Z")
        private val END_AT = OffsetDateTime.parse("2024-01-01T12:00:00Z")
    }
}

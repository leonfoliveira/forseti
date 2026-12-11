package com.forsetijudge.core.port.input.usecase.contest

import com.fasterxml.jackson.annotation.JsonIgnore
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import jakarta.validation.Valid
import jakarta.validation.constraints.AssertFalse
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.time.Duration
import java.time.OffsetDateTime
import java.util.UUID
import com.forsetijudge.core.domain.entity.Problem as ProblemEntity

interface UpdateContestUseCase {
    /**
     * Updates an existing contest with the provided command data.
     *
     * @param command The command containing the data for updating the contest.
     * @return The updated contest entity.
     */
    fun execute(
        @Valid command: Command,
    ): ContestWithMembersAndProblemsResponseDTO

    /**
     * Command for updating a contest, containing all necessary fields for the update operation.
     *
     * @param contestId The ID of the contest to be updated.
     * @param slug The unique slug for the contest, used in URLs and must be unique across all contests.
     * @param title The title of the contest, which must not be blank and has a maximum length of 255 characters.
     * @param languages The list of programming languages allowed in the
     * @param startAt The scheduled start time of the contest.
     * @param endAt The scheduled end time of the contest, which must be in the future and after the start time.
     * @param autoFreezeAt The time at which the scoreboard will be automatically frozen, which must be before the end time.
     * @param members The list of members participating in the contest, which must have unique logins and valid types.
     * @param problems The list of problems included in the contest, which must have unique letters and valid attributes such as time and memory limits.
     */
    data class Command(
        val contestId: UUID,
        @field:NotBlank(message = "'slug' must not be blank")
        @field:Size(max = Params.CONTEST_SLUG_MAX_LENGTH, message = "'slug' must be at most {max} characters long")
        @field:Pattern(
            regexp = Params.CONTEST_SLUG_PATTERN,
            message = "'slug' can only contain letters, numbers, and hyphens",
        )
        val slug: String,
        @field:NotBlank(message = "'title' must not be blank")
        @field:Size(max = Params.CONTEST_TITLE_MAX_LENGTH, message = "'title' must be at most {max} characters long")
        val title: String,
        @field:NotEmpty(message = "'languages' must not be empty")
        val languages: List<Submission.Language>,
        val startAt: OffsetDateTime,
        val endAt: OffsetDateTime,
        val autoFreezeAt: OffsetDateTime?,
        val ipCIDRs: List<String>,
        @field:Valid
        val settings: Settings,
        @field:Valid
        @field:Size(
            max = Params.CONTEST_MEMBERS_MAX_COUNT,
            message = "'members' must have at most {max} items",
        )
        val members: List<Member>,
        @field:Valid
        @field:Size(
            max = Params.CONTEST_PROBLEMS_MAX_COUNT,
            message = "'problems' must have at most {max} items",
        )
        val problems: List<Problem>,
    ) {
        @get:JsonIgnore
        @get:AssertTrue(message = "'endAt' must be after start date")
        val isEndAtAfterStartAt: Boolean
            get() = startAt.isBefore(endAt)

        @get:JsonIgnore
        @get:AssertTrue(message = "'endAt' - 'startAt' must be at most 30 days")
        val isContestSizeOnLimit: Boolean
            get() = Duration.between(startAt, endAt).toMillis() <= Duration.ofDays(30).toMillis()

        @get:JsonIgnore
        @get:AssertTrue(message = "Invalid IPv4 CIDR format (expected format: xxx.xxx.xxx.xxx/xx)")
        val isIpCIDRsValid: Boolean
            get() = ipCIDRs.all { IP_CIDR_REGEX.matches(it) }

        data class Member(
            val id: UUID? = null,
            val type: Member.Type,
            @field:NotBlank(message = "'members.name' must not be blank")
            @field:Size(
                max = Params.MEMBER_NAME_MAX_LENGTH,
                message = "'members.name' must be at most {max} characters long",
            )
            val name: String,
            @field:NotBlank(message = "'members.login' must not be blank")
            @field:Size(
                max = Params.MEMBER_LOGIN_MAX_LENGTH,
                message = "'members.login' must be at most {max} characters long",
            )
            @field:Pattern(
                regexp = Params.MEMBER_LOGIN_PATTERN,
                message = "'members.login' can only contain letters, numbers, underscores, and hyphens",
            )
            val login: String,
            @field:Size(
                max = Params.MEMBER_PASSWORD_MAX_LENGTH,
                message = "'members.password' must be at most {max} characters long",
            )
            val password: String? = null,
            @field:Pattern(
                regexp = Params.MEMBER_IP_PATTERN,
                message = "'members.ip' must be a valid IPv4 address",
            )
            val ip: String? = null,
        ) {
            @get:JsonIgnore
            @get:AssertFalse(message = "'members.password' is required when creating a member")
            val isIdAndPasswordNull: Boolean
                get() = id == null && password.isNullOrBlank()
        }

        @get:JsonIgnore
        @get:AssertFalse(message = "'members.login' must be unique")
        val isLoginDuplicated: Boolean
            get() = members.groupBy { it.login }.any { it.value.size > 1 }

        data class Problem(
            val id: UUID? = null,
            val letter: Char,
            @field:Pattern(
                Params.PROBLEM_COLOR_PATTERN,
                message = "'problems.color' must be a valid hexadecimal color code starting with # (e.g., #FFFFFF)",
            )
            val color: String,
            @field:NotBlank(message = "'problems.title' must not be blank")
            @field:Size(
                max = Params.PROBLEM_TITLE_MAX_LENGTH,
                message = "'problems.title' must be at most {max} characters long",
            )
            val title: String,
            @field:Valid
            val description: AttachmentCommandDTO,
            @field:Min(1, message = "'problems.timeLimitMs' must be positive")
            @field:Max(
                Params.PROBLEM_TIME_LIMIT_MAX_MS,
                message = "'problems.timeLimitMs' must be at most {value}",
            )
            val timeLimitMs: Int,
            @field:Min(1, message = "'problems.memoryLimitMb' must be positive")
            @field:Max(
                Params.PROBLEM_MEMORY_LIMIT_MAX_MB,
                message = "'problems.memoryLimitMb' must be at most {value}",
            )
            val memoryLimitMb: Int,
            @field:Valid
            val testCases: AttachmentCommandDTO,
            val checkerType: ProblemEntity.CheckerType = ProblemEntity.CheckerType.TOKENS,
            val floatTolerance: Double? = null,
            @field:Valid
            val checker: AttachmentCommandDTO? = null,
            val checkerLanguage: Submission.Language? = null,
        ) {
            @get:JsonIgnore
            @get:AssertTrue(
                message =
                    "'problems.floatTolerance' must be greater than 0 and at most " +
                        "${Params.PROBLEM_FLOAT_TOLERANCE_MAX} for the FLOAT checker and null otherwise",
            )
            val isFloatToleranceValid: Boolean
                get() =
                    when (checkerType) {
                        ProblemEntity.CheckerType.FLOAT ->
                            floatTolerance != null &&
                                floatTolerance > 0 &&
                                floatTolerance <= Params.PROBLEM_FLOAT_TOLERANCE_MAX
                        ProblemEntity.CheckerType.TOKENS,
                        ProblemEntity.CheckerType.CUSTOM,
                        -> floatTolerance == null
                    }

            @get:JsonIgnore
            @get:AssertTrue(
                message =
                    "'problems.checker' and 'problems.checkerLanguage' are required for the CUSTOM checker " +
                        "and must be null otherwise",
            )
            val isCustomCheckerValid: Boolean
                get() =
                    when (checkerType) {
                        ProblemEntity.CheckerType.CUSTOM -> checker != null && checkerLanguage != null
                        ProblemEntity.CheckerType.TOKENS,
                        ProblemEntity.CheckerType.FLOAT,
                        -> checker == null && checkerLanguage == null
                    }
        }

        @get:JsonIgnore
        @get:AssertFalse(message = "'problems.letter' must be unique")
        val isProblemLetterDuplicated: Boolean
            get() = problems.groupBy { it.letter }.any { it.value.size > 1 }

        companion object {
            private val IP_CIDR_REGEX = Regex(Params.CONTEST_IP_CIDR_PATTERN)
        }

        data class Settings(
            val autoJudgeMode: Contest.AutoJudgeMode,
            val isClarificationEnabled: Boolean,
            val isPrintRequestEnabled: Boolean,
            val isSpectatorEnabled: Boolean,
        )
    }
}

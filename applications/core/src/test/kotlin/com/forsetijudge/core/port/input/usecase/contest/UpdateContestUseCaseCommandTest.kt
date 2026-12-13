package com.forsetijudge.core.port.input.usecase.contest

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertValid
import com.forsetijudge.core.port.input.usecase.CommandValidator.assertViolations
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import java.time.OffsetDateTime
import java.util.UUID

class UpdateContestUseCaseCommandTest {
    private val startAt = OffsetDateTime.now().minusHours(1)

    private val member =
        UpdateContestUseCase.Command.Member(
            type = Member.Type.CONTESTANT,
            name = "Contestant",
            login = "contestant_1",
            password = "password",
            ip = "192.168.0.1",
        )

    private val problem =
        UpdateContestUseCase.Command.Problem(
            letter = 'A',
            color = "#FFaa00",
            title = "Problem A",
            description = AttachmentCommandDTO(id = UUID.randomUUID()),
            timeLimitMs = 1000,
            memoryLimitMb = 256,
            testCases = AttachmentCommandDTO(id = UUID.randomUUID()),
        )

    private val command =
        UpdateContestUseCase.Command(
            contestId = UUID.randomUUID(),
            version = 1L,
            slug = "contest-1",
            title = "Contest",
            languages = listOf(Submission.Language.JAVA_21),
            startAt = startAt,
            endAt = startAt.plusHours(5),
            autoFreezeAt = null,
            ipCIDRs = listOf("10.0.0.0/8"),
            settings =
                UpdateContestUseCase.Command.Settings(
                    autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                    isClarificationEnabled = true,
                    isPrintRequestEnabled = true,
                    isBalloonEnabled = true,
                    isSpectatorEnabled = true,
                ),
            members = listOf(member),
            problems = listOf(problem),
        )

    @Test
    fun `should accept a valid command`() {
        assertValid(command)
    }

    @Test
    fun `should accept startAt in the past`() {
        val pastStartAt = OffsetDateTime.now().minusDays(1)

        assertValid(command.copy(startAt = pastStartAt, endAt = pastStartAt.plusHours(1)))
    }

    @Test
    fun `should accept empty members, problems and ip CIDRs`() {
        assertValid(command.copy(members = emptyList(), problems = emptyList(), ipCIDRs = emptyList()))
    }

    @Test
    fun `should reject blank slug`() {
        assertViolations(
            command.copy(slug = " "),
            "'slug' must not be blank",
            "'slug' can only contain letters, numbers, and hyphens",
        )
    }

    @Test
    fun `should reject slug longer than maximum length`() {
        assertViolations(
            command.copy(slug = "a".repeat(Params.CONTEST_SLUG_MAX_LENGTH + 1)),
            "'slug' must be at most ${Params.CONTEST_SLUG_MAX_LENGTH} characters long",
        )
    }

    @ParameterizedTest
    @ValueSource(strings = ["contest slug", "contest.slug", "contest/slug"])
    fun `should reject slug with invalid characters`(slug: String) {
        assertViolations(command.copy(slug = slug), "'slug' can only contain letters, numbers, and hyphens")
    }

    @Test
    fun `should reject blank title`() {
        assertViolations(command.copy(title = ""), "'title' must not be blank")
    }

    @Test
    fun `should reject title longer than maximum length`() {
        assertViolations(
            command.copy(title = "a".repeat(Params.CONTEST_TITLE_MAX_LENGTH + 1)),
            "'title' must be at most ${Params.CONTEST_TITLE_MAX_LENGTH} characters long",
        )
    }

    @Test
    fun `should reject empty languages`() {
        assertViolations(command.copy(languages = emptyList()), "'languages' must not be empty")
    }

    @Test
    fun `should reject endAt not after startAt`() {
        assertViolations(command.copy(endAt = startAt), "'endAt' must be after start date")
    }

    @Test
    fun `should accept contest of any length`() {
        assertValid(command.copy(endAt = startAt.plusDays(365)))
    }

    @ParameterizedTest
    @ValueSource(strings = ["0.0.0.0/0", "192.168.1.0/24", "255.255.255.255/32", "2001:db8::/32", "::/0", "2001:db8::1/128"])
    fun `should accept valid ip CIDRs`(ipCIDR: String) {
        assertValid(command.copy(ipCIDRs = listOf(ipCIDR)))
    }

    @ParameterizedTest
    @ValueSource(strings = ["192.168.1.0", "192.168.1.0/33", "256.0.0.0/8", "10.0.0/8", "invalid", "2001:db8::/129", "2001:db8::g/32"])
    fun `should reject invalid ip CIDRs`(ipCIDR: String) {
        assertViolations(
            command.copy(ipCIDRs = listOf(ipCIDR)),
            "'ipCIDRs' must be IPv4 or IPv6 CIDR blocks (for example 192.0.2.0/24 or 2001:db8::/32)",
        )
    }

    @Test
    fun `should reject ip CIDRs when any entry is invalid`() {
        assertViolations(
            command.copy(ipCIDRs = listOf("10.0.0.0/8", "invalid")),
            "'ipCIDRs' must be IPv4 or IPv6 CIDR blocks (for example 192.0.2.0/24 or 2001:db8::/32)",
        )
    }

    @Test
    fun `should accept members up to the maximum count`() {
        val members = (1..Params.CONTEST_MEMBERS_MAX_COUNT).map { member.copy(login = "member$it") }

        assertValid(command.copy(members = members))
    }

    @Test
    fun `should reject members above the maximum count`() {
        val members = (1..Params.CONTEST_MEMBERS_MAX_COUNT + 1).map { member.copy(login = "member$it") }

        assertViolations(
            command.copy(members = members),
            "'members' must have at most ${Params.CONTEST_MEMBERS_MAX_COUNT} items",
        )
    }

    @Test
    fun `should reject duplicated member logins`() {
        assertViolations(
            command.copy(members = listOf(member, member.copy(name = "Other"))),
            "'members.login' must be unique",
        )
    }

    @Test
    fun `should reject blank member name`() {
        assertViolations(
            command.copy(members = listOf(member.copy(name = " "))),
            "'members.name' must not be blank",
        )
    }

    @Test
    fun `should reject member name longer than maximum length`() {
        assertViolations(
            command.copy(members = listOf(member.copy(name = "a".repeat(Params.MEMBER_NAME_MAX_LENGTH + 1)))),
            "'members.name' must be at most ${Params.MEMBER_NAME_MAX_LENGTH} characters long",
        )
    }

    @Test
    fun `should reject blank member login`() {
        assertViolations(
            command.copy(members = listOf(member.copy(login = ""))),
            "'members.login' must not be blank",
            "'members.login' can only contain letters, numbers, underscores, and hyphens",
        )
    }

    @Test
    fun `should reject member login longer than maximum length`() {
        assertViolations(
            command.copy(members = listOf(member.copy(login = "a".repeat(Params.MEMBER_LOGIN_MAX_LENGTH + 1)))),
            "'members.login' must be at most ${Params.MEMBER_LOGIN_MAX_LENGTH} characters long",
        )
    }

    @ParameterizedTest
    @ValueSource(strings = ["member login", "member.login", "member@login"])
    fun `should reject member login with invalid characters`(login: String) {
        assertViolations(
            command.copy(members = listOf(member.copy(login = login))),
            "'members.login' can only contain letters, numbers, underscores, and hyphens",
        )
    }

    @Test
    fun `should reject member password longer than maximum length`() {
        assertViolations(
            command.copy(members = listOf(member.copy(password = "a".repeat(Params.MEMBER_PASSWORD_MAX_LENGTH + 1)))),
            "'members.password' must be at most ${Params.MEMBER_PASSWORD_MAX_LENGTH} characters long",
        )
    }

    @Test
    fun `should accept existing member without password`() {
        assertValid(command.copy(members = listOf(member.copy(id = UUID.randomUUID(), password = null))))
    }

    @ParameterizedTest
    @ValueSource(strings = ["", "   "])
    fun `should reject new member with blank password`(password: String) {
        assertViolations(
            command.copy(members = listOf(member.copy(password = password))),
            "'members.password' is required when creating a member",
        )
    }

    @Test
    fun `should reject new member without password`() {
        assertViolations(
            command.copy(members = listOf(member.copy(password = null))),
            "'members.password' is required when creating a member",
        )
    }

    @ParameterizedTest
    @ValueSource(strings = ["192.168.0.1", "2001:db8::1", "::1"])
    fun `should accept IPv4 and IPv6 member ips`(ip: String) {
        assertValid(command.copy(members = listOf(member.copy(ip = ip))))
    }

    @Test
    fun `should accept member without ip`() {
        assertValid(command.copy(members = listOf(member.copy(ip = null))))
    }

    @ParameterizedTest
    @ValueSource(strings = ["256.0.0.1", "192.168.0", "192.168.0.1/24", "invalid", "2001:db8::/32", "example.com"])
    fun `should reject invalid member ip`(ip: String) {
        assertViolations(
            command.copy(members = listOf(member.copy(ip = ip))),
            "'members.ip' must be a valid IPv4 or IPv6 address",
        )
    }

    @Test
    fun `should accept problems up to the maximum count`() {
        val problems = (0 until Params.CONTEST_PROBLEMS_MAX_COUNT).map { problem.copy(letter = 'A' + it) }

        assertValid(command.copy(problems = problems))
    }

    @Test
    fun `should reject problems above the maximum count`() {
        val problems = (0..Params.CONTEST_PROBLEMS_MAX_COUNT).map { problem.copy(letter = 'A' + it) }

        assertViolations(
            command.copy(problems = problems),
            "'problems' must have at most ${Params.CONTEST_PROBLEMS_MAX_COUNT} items",
        )
    }

    @Test
    fun `should reject duplicated problem letters`() {
        assertViolations(
            command.copy(problems = listOf(problem, problem.copy(title = "Other"))),
            "'problems.letter' must be unique",
        )
    }

    @ParameterizedTest
    @ValueSource(strings = ["FFFFFF", "#FFF", "#GGGGGG", "#FFFFFFF"])
    fun `should reject invalid problem color`(color: String) {
        assertViolations(
            command.copy(problems = listOf(problem.copy(color = color))),
            "'problems.color' must be a valid hexadecimal color code starting with # (e.g., #FFFFFF)",
        )
    }

    @Test
    fun `should reject blank problem title`() {
        assertViolations(
            command.copy(problems = listOf(problem.copy(title = " "))),
            "'problems.title' must not be blank",
        )
    }

    @Test
    fun `should reject problem title longer than maximum length`() {
        assertViolations(
            command.copy(problems = listOf(problem.copy(title = "a".repeat(Params.PROBLEM_TITLE_MAX_LENGTH + 1)))),
            "'problems.title' must be at most ${Params.PROBLEM_TITLE_MAX_LENGTH} characters long",
        )
    }

    @Test
    fun `should accept problem limits at their boundaries`() {
        val problems =
            listOf(
                problem.copy(letter = 'A', timeLimitMs = 1, memoryLimitMb = 1),
                problem.copy(
                    letter = 'B',
                    timeLimitMs = Params.PROBLEM_TIME_LIMIT_MAX_MS.toInt(),
                    memoryLimitMb = Params.PROBLEM_MEMORY_LIMIT_MAX_MB.toInt(),
                ),
            )

        assertValid(command.copy(problems = problems))
    }

    @Test
    fun `should accept problem checkers with valid tolerances`() {
        val problems =
            listOf(
                problem.copy(letter = 'A', checkerType = Problem.CheckerType.TOKENS, floatTolerance = null),
                problem.copy(letter = 'B', checkerType = Problem.CheckerType.FLOAT, floatTolerance = 1e-9),
                problem.copy(
                    letter = 'C',
                    checkerType = Problem.CheckerType.FLOAT,
                    floatTolerance = Params.PROBLEM_FLOAT_TOLERANCE_MAX,
                ),
            )

        assertValid(command.copy(problems = problems))
    }

    @Test
    fun `should accept a CUSTOM checker with its source code and language`() {
        val checker =
            problem.copy(
                checkerType = Problem.CheckerType.CUSTOM,
                checker = AttachmentCommandDTO(UUID.randomUUID()),
                checkerLanguage = Submission.Language.CPP_17,
            )

        assertValid(command.copy(problems = listOf(checker)))
    }

    @ParameterizedTest
    @CsvSource(
        "CUSTOM,false,false",
        "CUSTOM,true,false",
        "CUSTOM,false,true",
        "TOKENS,true,false",
        "TOKENS,false,true",
    )
    fun `should reject an invalid CUSTOM checker`(
        checkerType: Problem.CheckerType,
        hasChecker: Boolean,
        hasLanguage: Boolean,
    ) {
        val invalid =
            problem.copy(
                checkerType = checkerType,
                checker = if (hasChecker) AttachmentCommandDTO(UUID.randomUUID()) else null,
                checkerLanguage = if (hasLanguage) Submission.Language.PYTHON_312 else null,
            )

        assertViolations(
            command.copy(problems = listOf(invalid)),
            "'problems.checker' and 'problems.checkerLanguage' are required for the CUSTOM checker " +
                "and must be null otherwise",
        )
    }

    @ParameterizedTest
    @CsvSource(
        "FLOAT,",
        "FLOAT,0",
        "FLOAT,-0.000001",
        "FLOAT,1.5",
        "TOKENS,0.000001",
    )
    fun `should reject invalid problem float tolerance`(
        checkerType: Problem.CheckerType,
        floatTolerance: Double?,
    ) {
        assertViolations(
            command.copy(problems = listOf(problem.copy(checkerType = checkerType, floatTolerance = floatTolerance))),
            "'problems.floatTolerance' must be greater than 0 and at most ${Params.PROBLEM_FLOAT_TOLERANCE_MAX} " +
                "for the FLOAT checker and null otherwise",
        )
    }

    @ParameterizedTest
    @ValueSource(ints = [0, -1])
    fun `should reject non positive problem time limit`(timeLimitMs: Int) {
        assertViolations(
            command.copy(problems = listOf(problem.copy(timeLimitMs = timeLimitMs))),
            "'problems.timeLimitMs' must be positive",
        )
    }

    @Test
    fun `should reject problem time limit above maximum`() {
        assertViolations(
            command.copy(problems = listOf(problem.copy(timeLimitMs = Params.PROBLEM_TIME_LIMIT_MAX_MS.toInt() + 1))),
            "'problems.timeLimitMs' must be at most ${Params.PROBLEM_TIME_LIMIT_MAX_MS}",
        )
    }

    @ParameterizedTest
    @ValueSource(ints = [0, -1])
    fun `should reject non positive problem memory limit`(memoryLimitMb: Int) {
        assertViolations(
            command.copy(problems = listOf(problem.copy(memoryLimitMb = memoryLimitMb))),
            "'problems.memoryLimitMb' must be positive",
        )
    }

    @Test
    fun `should reject problem memory limit above maximum`() {
        assertViolations(
            command.copy(problems = listOf(problem.copy(memoryLimitMb = Params.PROBLEM_MEMORY_LIMIT_MAX_MB.toInt() + 1))),
            "'problems.memoryLimitMb' must be at most ${Params.PROBLEM_MEMORY_LIMIT_MAX_MB}",
        )
    }
}

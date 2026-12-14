package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.attachment.AttachmentCommiter
import com.forsetijudge.core.application.helper.problem.TestCasesValidator
import com.forsetijudge.core.application.helper.session.SessionDeleter
import com.forsetijudge.core.application.helper.session.SessionUpdater
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.exception.BusinessException
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.input.usecase.contest.UpdateContestUseCase
import com.forsetijudge.core.port.output.cryptography.Hasher
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.inOrder
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class UpdateContestServiceTest {
    private val contests = mock<ContestRepository>()
    private val problems = mock<ProblemRepository>()
    private val members = mock<MemberRepository>()
    private val attachments = mock<AttachmentRepository>()
    private val hasher = mock<Hasher>()
    private val validator = mock<TestCasesValidator>()
    private val committer = mock<AttachmentCommiter>()
    private val sessionDeleter = mock<SessionDeleter>()
    private val sessionUpdater = mock<SessionUpdater>()
    private val events = mock<BusinessEventPublisher>()
    private val service =
        UpdateContestService(
            contests,
            problems,
            members,
            attachments,
            hasher,
            validator,
            committer,
            sessionDeleter,
            sessionUpdater,
            events,
            dateTimeUtil = TestDateTimeUtil.system(),
        )

    @AfterEach
    fun clearAuthentication() = TestAuthentication.clear()

    @Test
    fun `updates contest attributes and emits update event`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val endAt = startAt.plusHours(1)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = endAt)
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(contests.existsBySlugAndIdNot("updated", contest.id)).thenReturn(false)
        val command =
            UpdateContestUseCase.Command(
                contestId = contest.id,
                version = contest.version,
                slug = "updated",
                title = "Updated title",
                languages = listOf(Submission.Language.JAVA_21),
                startAt = startAt,
                endAt = endAt,
                autoFreezeAt = contest.autoFreezeAt,
                ipCIDRs = listOf("192.168.0.1/24"),
                settings =
                    UpdateContestUseCase.Command.Settings(
                        autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                        isClarificationEnabled = true,
                        isPrintRequestEnabled = true,
                        isBalloonEnabled = true,
                        isSpectatorEnabled = true,
                    ),
                members = emptyList(),
                problems = emptyList(),
            )

        val response = service.execute(command)

        assertEquals(contest.id, response.id)
        assertEquals("updated", contest.slug)
        assertEquals("Updated title", contest.title)
        assertEquals(listOf(Submission.Language.JAVA_21), contest.languages)
        verify(contests).save(contest)
        verify(events).publish(ContestEvent.Updated(contest.id, admin.id))
        verify(events, never()).publish(any<ContestEvent.AutoFreezeRescheduled>())
        verify(events, never()).publish(any<LeaderboardEvent.Invalidated>())
    }

    @Test
    fun `updates the end time of a paused contest whose end time has passed`() {
        val startAt = OffsetDateTime.now().minusHours(2).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val contest =
            MockEntityFactory.contest(
                startAt = startAt,
                endAt = OffsetDateTime.now().minusMinutes(10),
                pausedAt = OffsetDateTime.now().minusMinutes(30),
            )
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
        val newEndAt = OffsetDateTime.now().plusHours(1)
        val command =
            UpdateContestUseCase.Command(
                contestId = contest.id,
                version = contest.version,
                slug = contest.slug,
                title = contest.title,
                languages = contest.languages,
                startAt = startAt,
                endAt = newEndAt,
                autoFreezeAt = null,
                ipCIDRs = emptyList(),
                settings =
                    UpdateContestUseCase.Command.Settings(
                        autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                        isClarificationEnabled = true,
                        isPrintRequestEnabled = true,
                        isBalloonEnabled = true,
                        isSpectatorEnabled = true,
                    ),
                members = emptyList(),
                problems = emptyList(),
            )

        service.execute(command)

        assertEquals(newEndAt, contest.endAt)
        verify(contests).save(contest)
    }

    @Test
    fun `creates and updates problems with their checkers`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val endAt = startAt.plusHours(1)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = endAt)
        val existing = MockEntityFactory.problem(contest = contest, letter = 'A')
        val description = MockEntityFactory.attachment(contest = contest)
        val testCases =
            MockEntityFactory.attachment(
                contest = contest,
                context = Attachment.Context.PROBLEM_TEST_CASES,
            )
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(existing))
        whenever(committer.commitAll(eq(contest.id), any()))
            .thenReturn(mapOf(description.id to description, testCases.id to testCases))
        val command =
            UpdateContestUseCase.Command(
                contestId = contest.id,
                version = contest.version,
                slug = contest.slug,
                title = contest.title,
                languages = contest.languages,
                startAt = startAt,
                endAt = endAt,
                autoFreezeAt = null,
                ipCIDRs = emptyList(),
                settings =
                    UpdateContestUseCase.Command.Settings(
                        autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                        isClarificationEnabled = true,
                        isPrintRequestEnabled = true,
                        isBalloonEnabled = true,
                        isSpectatorEnabled = true,
                    ),
                members = emptyList(),
                problems =
                    listOf(
                        UpdateContestUseCase.Command.Problem(
                            id = existing.id,
                            letter = 'A',
                            color = "#ABCDEF",
                            title = existing.title,
                            description = AttachmentCommandDTO(existing.description.id),
                            timeLimitMs = existing.timeLimitMs,
                            memoryLimitMb = existing.memoryLimitMb,
                            testCases = AttachmentCommandDTO(existing.testCases.id),
                            checkerType = Problem.CheckerType.FLOAT,
                            floatTolerance = 1e-6,
                        ),
                        UpdateContestUseCase.Command.Problem(
                            letter = 'B',
                            color = "#654321",
                            title = "New problem",
                            description = AttachmentCommandDTO(description.id),
                            timeLimitMs = 1000,
                            memoryLimitMb = 256,
                            testCases = AttachmentCommandDTO(testCases.id),
                            checkerType = Problem.CheckerType.FLOAT,
                            floatTolerance = 1e-4,
                        ),
                    ),
            )

        val response = service.execute(command)

        assertEquals(Problem.CheckerType.FLOAT, existing.checkerType)
        assertEquals(1e-6, existing.floatTolerance)
        assertEquals("#abcdef", existing.color)
        // Cached cells carry the old color
        verify(events).publish(LeaderboardEvent.Invalidated(contest.id))
        val saved = argumentCaptor<List<Problem>>()
        verify(problems, times(2)).saveAll(saved.capture())
        val created = saved.firstValue.single()
        assertEquals('B', created.letter)
        assertEquals(Problem.CheckerType.FLOAT, created.checkerType)
        assertEquals(1e-4, created.floatTolerance)
        assertEquals(listOf(existing), saved.secondValue)
        assertEquals(listOf(existing.id, created.id), response.problems.map { it.id })
    }

    @Test
    fun `creates CUSTOM problems and switches checkers revalidating the current test cases`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val endAt = startAt.plusHours(1)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = endAt)
        val toCustom = MockEntityFactory.problem(contest = contest, letter = 'A')
        val oldChecker = MockEntityFactory.attachment(contest = contest, context = Attachment.Context.PROBLEM_CHECKER)
        val fromCustom =
            MockEntityFactory.problem(
                contest = contest,
                letter = 'B',
                checkerType = Problem.CheckerType.CUSTOM,
                checker = oldChecker,
                checkerLanguage = Submission.Language.CPP_17,
            )
        val description = MockEntityFactory.attachment(contest = contest)
        val testCases = MockEntityFactory.attachment(contest = contest, context = Attachment.Context.PROBLEM_TEST_CASES)
        val checker = MockEntityFactory.attachment(contest = contest, context = Attachment.Context.PROBLEM_CHECKER)
        val newChecker = MockEntityFactory.attachment(contest = contest, context = Attachment.Context.PROBLEM_CHECKER)
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(toCustom, fromCustom))
        whenever(committer.commitAll(eq(contest.id), any())).thenReturn(
            mapOf(description.id to description, testCases.id to testCases, checker.id to checker, newChecker.id to newChecker),
        )

        fun existing(problem: Problem) =
            UpdateContestUseCase.Command.Problem(
                id = problem.id,
                letter = problem.letter,
                color = problem.color,
                title = problem.title,
                description = AttachmentCommandDTO(problem.description.id),
                timeLimitMs = problem.timeLimitMs,
                memoryLimitMb = problem.memoryLimitMb,
                testCases = AttachmentCommandDTO(problem.testCases.id),
            )
        val command =
            UpdateContestUseCase.Command(
                contestId = contest.id,
                version = contest.version,
                slug = contest.slug,
                title = contest.title,
                languages = contest.languages,
                startAt = startAt,
                endAt = endAt,
                autoFreezeAt = null,
                ipCIDRs = emptyList(),
                settings =
                    UpdateContestUseCase.Command.Settings(
                        autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                        isClarificationEnabled = true,
                        isPrintRequestEnabled = true,
                        isBalloonEnabled = true,
                        isSpectatorEnabled = true,
                    ),
                members = emptyList(),
                problems =
                    listOf(
                        existing(toCustom).copy(
                            checkerType = Problem.CheckerType.CUSTOM,
                            checker = AttachmentCommandDTO(newChecker.id),
                            checkerLanguage = Submission.Language.JAVA_21,
                        ),
                        existing(fromCustom),
                        UpdateContestUseCase.Command.Problem(
                            letter = 'C',
                            color = "#654321",
                            title = "New problem",
                            description = AttachmentCommandDTO(description.id),
                            timeLimitMs = 1000,
                            memoryLimitMb = 256,
                            testCases = AttachmentCommandDTO(testCases.id),
                            checkerType = Problem.CheckerType.CUSTOM,
                            checker = AttachmentCommandDTO(checker.id),
                            checkerLanguage = Submission.Language.PYTHON_312,
                        ),
                    ),
            )

        val response = service.execute(command)

        val requests = argumentCaptor<List<AttachmentCommiter.Request>>()
        verify(committer).commitAll(eq(contest.id), requests.capture())
        assertTrue(requests.firstValue.contains(AttachmentCommiter.Request(checker.id, Attachment.Context.PROBLEM_CHECKER)))
        assertTrue(requests.firstValue.contains(AttachmentCommiter.Request(newChecker.id, Attachment.Context.PROBLEM_CHECKER)))
        verify(validator).validate(testCases, Problem.CheckerType.CUSTOM)
        verify(validator).validate(toCustom.testCases, Problem.CheckerType.CUSTOM)
        verify(validator).validate(fromCustom.testCases, Problem.CheckerType.TOKENS)
        assertEquals(Problem.CheckerType.CUSTOM, toCustom.checkerType)
        assertEquals(newChecker, toCustom.checker)
        assertEquals(Submission.Language.JAVA_21, toCustom.checkerLanguage)
        assertEquals(Problem.CheckerType.TOKENS, fromCustom.checkerType)
        assertEquals(null, fromCustom.checker)
        assertEquals(null, fromCustom.checkerLanguage)
        val created = response.problems.single { it.letter == 'C' }
        assertEquals(checker.id, created.checker?.id)
        assertEquals(Submission.Language.PYTHON_312, created.checkerLanguage)
    }

    @Test
    fun `keeps the checker and skips revalidation when a CUSTOM problem keeps its attachments`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val endAt = startAt.plusHours(1)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = endAt)
        val checker = MockEntityFactory.attachment(contest = contest, context = Attachment.Context.PROBLEM_CHECKER)
        val problem =
            MockEntityFactory.problem(
                contest = contest,
                checkerType = Problem.CheckerType.CUSTOM,
                checker = checker,
                checkerLanguage = Submission.Language.CPP_17,
            )
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(problem))
        whenever(committer.commitAll(eq(contest.id), any())).thenReturn(emptyMap())
        val command =
            UpdateContestUseCase.Command(
                contestId = contest.id,
                version = contest.version,
                slug = contest.slug,
                title = contest.title,
                languages = contest.languages,
                startAt = startAt,
                endAt = endAt,
                autoFreezeAt = null,
                ipCIDRs = emptyList(),
                settings =
                    UpdateContestUseCase.Command.Settings(
                        autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                        isClarificationEnabled = true,
                        isPrintRequestEnabled = true,
                        isBalloonEnabled = true,
                        isSpectatorEnabled = true,
                    ),
                members = emptyList(),
                problems =
                    listOf(
                        UpdateContestUseCase.Command.Problem(
                            id = problem.id,
                            letter = problem.letter,
                            color = problem.color,
                            title = problem.title,
                            description = AttachmentCommandDTO(problem.description.id),
                            timeLimitMs = problem.timeLimitMs,
                            memoryLimitMb = problem.memoryLimitMb,
                            testCases = AttachmentCommandDTO(problem.testCases.id),
                            checkerType = Problem.CheckerType.CUSTOM,
                            checker = AttachmentCommandDTO(checker.id),
                            checkerLanguage = Submission.Language.NODE_22,
                        ),
                    ),
            )

        service.execute(command)

        verify(committer).commitAll(contest.id, emptyList())
        verify(validator, never()).validate(any(), any())
        assertEquals(checker, problem.checker)
        assertEquals(Submission.Language.NODE_22, problem.checkerLanguage)
    }

    @Test
    fun `deletes removed members before creating new members so logins can be reused`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = startAt.plusHours(1))
        val removed = MockEntityFactory.member(contest = contest, login = "alice")
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
        whenever(hasher.hash("password")).thenReturn("hashed")
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(removed))
        val command =
            UpdateContestUseCase.Command(
                contestId = contest.id,
                version = contest.version,
                slug = contest.slug,
                title = contest.title,
                languages = contest.languages,
                startAt = contest.startAt,
                endAt = contest.endAt,
                autoFreezeAt = null,
                ipCIDRs = emptyList(),
                settings =
                    UpdateContestUseCase.Command.Settings(
                        autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                        isClarificationEnabled = true,
                        isPrintRequestEnabled = true,
                        isBalloonEnabled = true,
                        isSpectatorEnabled = true,
                    ),
                members =
                    listOf(
                        UpdateContestUseCase.Command.Member(
                            type = Member.Type.CONTESTANT,
                            name = "Alice",
                            login = "alice",
                            password = "password",
                        ),
                    ),
                problems = emptyList(),
            )

        val response = service.execute(command)

        val saved = argumentCaptor<List<Member>>()
        val order = inOrder(members)
        order.verify(members).deleteAll(listOf(removed))
        order.verify(members, times(2)).saveAll(saved.capture())
        assertEquals(listOf("alice"), saved.firstValue.map { it.login })
        assertTrue(saved.secondValue.isEmpty())
        assertEquals(listOf("alice"), response.members.map { it.login })
        assertTrue(response.members.none { it.id == removed.id })
        verify(sessionDeleter).deleteByMember(removed)
    }

    @Test
    fun `updates member fields including the fixed IP`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = startAt.plusHours(1))
        val existing = MockEntityFactory.member(contest = contest, login = "alice", ip = "192.0.2.1")
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(existing))

        service.execute(
            command(contest).copy(
                members =
                    listOf(
                        UpdateContestUseCase.Command.Member(
                            id = existing.id,
                            type = Member.Type.UNOFFICIAL_CONTESTANT,
                            name = "Alice B.",
                            login = "alice",
                            ip = "192.0.2.2",
                        ),
                    ),
            ),
        )

        assertEquals(Member.Type.UNOFFICIAL_CONTESTANT, existing.type)
        assertEquals("Alice B.", existing.name)
        assertEquals("192.0.2.2", existing.ip)
        verify(members).saveAll(listOf(existing))
        verify(sessionDeleter, never()).deleteByMember(any())
        // The member's session carries the type, which changed
        verify(sessionUpdater).updateMember(existing)
    }

    @Test
    fun `keeps the session of members whose type and name did not change`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = startAt.plusHours(1))
        val existing = MockEntityFactory.member(contest = contest, login = "alice", type = Member.Type.CONTESTANT)
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(existing))

        service.execute(
            command(contest).copy(
                members =
                    listOf(
                        UpdateContestUseCase.Command.Member(
                            id = existing.id,
                            type = existing.type,
                            name = existing.name,
                            login = "alice2",
                        ),
                    ),
            ),
        )

        verify(sessionUpdater, never()).updateMember(any())
    }

    @Test
    fun `rejects renaming a member to the root login`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = startAt.plusHours(1))
        val existing = MockEntityFactory.member(contest = contest, login = "alice")
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(existing))

        assertThrows<ForbiddenException> {
            service.execute(
                command(contest).copy(
                    members =
                        listOf(
                            UpdateContestUseCase.Command.Member(
                                id = existing.id,
                                type = existing.type,
                                name = existing.name,
                                login = Member.ROOT_LOGIN,
                            ),
                        ),
                ),
            )
        }

        assertEquals("alice", existing.login)
        verify(contests, never()).save(any())
    }

    @Test
    fun `rejects an update made from an outdated version of the contest`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = startAt.plusHours(1))
        contest.version = 3
        val existing = MockEntityFactory.member(contest = contest, login = "alice")
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(members.findAllByContestId(contest.id)).thenReturn(listOf(existing))

        // Saved from a copy without the member another administrator added since
        assertThrows<ConflictException> {
            service.execute(command(contest).copy(version = 2, members = emptyList()))
        }

        verify(members, never()).deleteAll(any())
        verify(sessionDeleter, never()).deleteByMember(any())
        verify(contests, never()).save(any())
    }

    @Test
    fun `changes the contest version even when only its members change`() {
        val startAt = OffsetDateTime.now().plusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = startAt.plusHours(1))
        contest.updatedAt = OffsetDateTime.now().minusHours(1)
        val previousUpdatedAt = contest.updatedAt
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)

        service.execute(command(contest))

        // A dirty contest row makes JPA increment its version
        assertTrue(contest.updatedAt.isAfter(previousUpdatedAt))
        verify(contests).save(contest)
    }

    @Test
    fun `invalidates the leaderboard when a problem is deleted or its letter changes`() {
        val startAt = OffsetDateTime.now().minusHours(1).truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
        val contest = MockEntityFactory.contest(startAt = startAt, endAt = startAt.plusHours(3))
        val kept = MockEntityFactory.problem(contest = contest, letter = 'A')
        val deleted = MockEntityFactory.problem(contest = contest, letter = 'B')
        val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
        TestAuthentication.setMember(admin)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
        whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(kept, deleted))
        val keptCommand =
            UpdateContestUseCase.Command.Problem(
                id = kept.id,
                letter = kept.letter,
                color = kept.color,
                title = kept.title,
                description = AttachmentCommandDTO(kept.description.id),
                timeLimitMs = kept.timeLimitMs,
                memoryLimitMb = kept.memoryLimitMb,
                testCases = AttachmentCommandDTO(kept.testCases.id),
                checkerType = kept.checkerType,
                floatTolerance = kept.floatTolerance,
            )

        service.execute(command(contest).copy(problems = listOf(keptCommand)))
        verify(problems).deleteAll(listOf(deleted))
        verify(events).publish(LeaderboardEvent.Invalidated(contest.id))

        whenever(problems.findAllByContestId(contest.id)).thenReturn(listOf(kept))
        service.execute(command(contest).copy(problems = listOf(keptCommand.copy(letter = 'C'))))
        assertEquals('C', kept.letter)
        verify(events, times(2)).publish(LeaderboardEvent.Invalidated(contest.id))
    }

    private fun command(contest: Contest) =
        UpdateContestUseCase.Command(
            contestId = contest.id,
            version = contest.version,
            slug = contest.slug,
            title = contest.title,
            languages = contest.languages,
            startAt = contest.startAt,
            endAt = contest.endAt,
            autoFreezeAt = contest.autoFreezeAt,
            ipCIDRs = emptyList(),
            settings =
                UpdateContestUseCase.Command.Settings(
                    autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                    isClarificationEnabled = true,
                    isPrintRequestEnabled = true,
                    isBalloonEnabled = true,
                    isSpectatorEnabled = true,
                ),
            members = emptyList(),
            problems = emptyList(),
        )

    @Test
    fun `rejects root member additions and duplicate slug`() {
        val contest = MockEntityFactory.contest(startAt = OffsetDateTime.now().plusHours(1))
        val root = MockEntityFactory.member(type = Member.Type.ROOT)
        TestAuthentication.setMember(root)
        whenever(contests.findById(contest.id)).thenReturn(contest)
        whenever(members.findByIdAndContestIdOrRoot(root.id, contest.id)).thenReturn(root)
        val command =
            UpdateContestUseCase.Command(
                contestId = contest.id,
                version = contest.version,
                slug = "next",
                title = "Next contest",
                languages = listOf(Submission.Language.CPP_17),
                startAt = contest.startAt,
                endAt = contest.endAt,
                autoFreezeAt = contest.autoFreezeAt,
                ipCIDRs = listOf("192.168.0.1/24"),
                settings =
                    UpdateContestUseCase.Command.Settings(
                        autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                        isClarificationEnabled = true,
                        isPrintRequestEnabled = true,
                        isBalloonEnabled = true,
                        isSpectatorEnabled = true,
                    ),
                members =
                    listOf(
                        UpdateContestUseCase.Command.Member(
                            type = Member.Type.ROOT,
                            name = "Root",
                            login = "root2",
                            password = "pw",
                        ),
                    ),
                problems = emptyList(),
            )
        assertThrows<ForbiddenException> { service.execute(command) }

        whenever(contests.existsBySlugAndIdNot("next", contest.id)).thenReturn(true)
        assertThrows<ConflictException> {
            service.execute(command.copy(members = emptyList()))
        }

        assertThrows<BusinessException> {
            service.execute(command.copy(slug = "Error", members = emptyList()))
        }
        verify(contests, never()).save(any())
    }

    @Nested
    inner class AutoFreezeAt {
        private val now = OffsetDateTime.parse("2024-01-01T10:00:00Z")
        private val startAt = now.plusHours(1)
        private val endAt = now.plusHours(3)
        private val fixedService =
            UpdateContestService(
                contests,
                problems,
                members,
                attachments,
                hasher,
                validator,
                committer,
                sessionDeleter,
                sessionUpdater,
                events,
                dateTimeUtil = TestDateTimeUtil.fixed(now),
            )

        private fun update(
            autoFreezeAt: OffsetDateTime?,
            currentAutoFreezeAt: OffsetDateTime? = null,
            newEndAt: OffsetDateTime = endAt,
            slug: String = "sample-contest",
        ): Contest {
            val contest = MockEntityFactory.contest(startAt = startAt, endAt = endAt, autoFreezeAt = currentAutoFreezeAt)
            val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
            TestAuthentication.setMember(admin)
            whenever(contests.findById(contest.id)).thenReturn(contest)
            whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
            whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
            fixedService.execute(
                UpdateContestUseCase.Command(
                    contestId = contest.id,
                    version = contest.version,
                    slug = slug,
                    title = contest.title,
                    languages = contest.languages,
                    startAt = startAt,
                    endAt = newEndAt,
                    autoFreezeAt = autoFreezeAt,
                    ipCIDRs = emptyList(),
                    settings =
                        UpdateContestUseCase.Command.Settings(
                            autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                            isClarificationEnabled = true,
                            isPrintRequestEnabled = true,
                            isBalloonEnabled = true,
                            isSpectatorEnabled = true,
                        ),
                    members = emptyList(),
                    problems = emptyList(),
                ),
            )
            return contest
        }

        @ParameterizedTest
        @ValueSource(strings = ["2024-01-01T09:59:59Z", "2024-01-01T13:00:00Z", "2024-01-01T14:00:00Z"])
        fun `rejects a freeze time in the past or not before the end`(autoFreezeAt: String) {
            assertThrows<BusinessException> { update(OffsetDateTime.parse(autoFreezeAt)) }

            verify(events, never()).publish(any())
            verify(contests, never()).save(any())
        }

        @Test
        fun `rejects moving the end time to not after the unchanged freeze time`() {
            val autoFreezeAt = endAt.minusHours(1)

            assertThrows<BusinessException> {
                update(autoFreezeAt = autoFreezeAt, currentAutoFreezeAt = autoFreezeAt, newEndAt = autoFreezeAt)
            }

            verify(events, never()).publish(any())
            verify(contests, never()).save(any())
        }

        @Test
        fun `reschedules a freeze time in the future and before the end`() {
            val autoFreezeAt = endAt.minusSeconds(1)

            val contest = update(autoFreezeAt)

            verify(events).publish(ContestEvent.AutoFreezeRescheduled(contest.id, autoFreezeAt))
        }

        @Test
        fun `reschedules the removal of the freeze time`() {
            val contest = update(autoFreezeAt = null, currentAutoFreezeAt = endAt.minusHours(1))

            verify(events).publish(ContestEvent.AutoFreezeRescheduled(contest.id, null))
        }

        @Test
        fun `does not reschedule when the update fails after the freeze time checks`() {
            whenever(contests.existsBySlugAndIdNot(eq("taken"), any())).thenReturn(true)

            assertThrows<ConflictException> { update(autoFreezeAt = endAt.minusHours(1), slug = "taken") }

            verify(events, never()).publish(any())
        }
    }

    @Test
    fun `throws when contest cannot be found`() {
        val contestId = java.util.UUID.randomUUID()
        val root = MockEntityFactory.member(type = Member.Type.ROOT)
        TestAuthentication.setMember(root)
        whenever(contests.findById(contestId)).thenReturn(null)
        val command =
            UpdateContestUseCase.Command(
                contestId,
                1L,
                "slug",
                "Title",
                listOf(Submission.Language.CPP_17),
                OffsetDateTime.now().plusHours(1),
                OffsetDateTime.now().plusHours(2),
                null,
                emptyList(),
                UpdateContestUseCase.Command.Settings(
                    autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                    isClarificationEnabled = true,
                    isPrintRequestEnabled = true,
                    isBalloonEnabled = true,
                    isSpectatorEnabled = true,
                ),
                emptyList(),
                emptyList(),
            )
        assertThrows<NotFoundException> { service.execute(command) }
    }
}

package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.TestAuthentication
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.attachment.AttachmentCommiter
import com.forsetijudge.core.application.helper.problem.TestCasesValidator
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.exception.BusinessException
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.dto.command.AttachmentCommandDTO
import com.forsetijudge.core.port.input.usecase.contest.UpdateContestUseCase
import com.forsetijudge.core.port.output.cryptography.Hasher
import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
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
    private val autoFreezeQueueProducer = mock<AutoFreezeQueueProducer>()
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
            autoFreezeQueueProducer,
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
                        isSpectatorEnabled = true,
                    ),
                members = emptyList(),
                problems =
                    listOf(
                        UpdateContestUseCase.Command.Problem(
                            id = existing.id,
                            letter = 'A',
                            color = existing.color,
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
    }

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
                autoFreezeQueueProducer,
                events,
                dateTimeUtil = TestDateTimeUtil.fixed(now),
            )

        private fun update(autoFreezeAt: OffsetDateTime) {
            val contest = MockEntityFactory.contest(startAt = startAt, endAt = endAt, autoFreezeAt = null)
            val admin = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)
            TestAuthentication.setMember(admin)
            whenever(contests.findById(contest.id)).thenReturn(contest)
            whenever(members.findByIdAndContestIdOrRoot(admin.id, contest.id)).thenReturn(admin)
            whenever(contests.existsBySlugAndIdNot(contest.slug, contest.id)).thenReturn(false)
            fixedService.execute(
                UpdateContestUseCase.Command(
                    contestId = contest.id,
                    slug = contest.slug,
                    title = contest.title,
                    languages = contest.languages,
                    startAt = startAt,
                    endAt = endAt,
                    autoFreezeAt = autoFreezeAt,
                    ipCIDRs = emptyList(),
                    settings =
                        UpdateContestUseCase.Command.Settings(
                            autoJudgeMode = Contest.AutoJudgeMode.ENABLED,
                            isClarificationEnabled = true,
                            isPrintRequestEnabled = true,
                            isSpectatorEnabled = true,
                        ),
                    members = emptyList(),
                    problems = emptyList(),
                ),
            )
        }

        @ParameterizedTest
        @ValueSource(strings = ["2024-01-01T09:59:59Z", "2024-01-01T13:00:00Z", "2024-01-01T14:00:00Z"])
        fun `rejects a freeze time in the past or not before the end`(autoFreezeAt: String) {
            assertThrows<BusinessException> { update(OffsetDateTime.parse(autoFreezeAt)) }

            verify(autoFreezeQueueProducer, never()).produce(any(), any())
            verify(contests, never()).save(any())
        }

        @Test
        fun `schedules a freeze time in the future and before the end`() {
            val autoFreezeAt = endAt.minusSeconds(1)

            update(autoFreezeAt)

            verify(autoFreezeQueueProducer).produce(any(), eq(autoFreezeAt))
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
                    isSpectatorEnabled = true,
                ),
                emptyList(),
                emptyList(),
            )
        assertThrows<NotFoundException> { service.execute(command) }
    }
}

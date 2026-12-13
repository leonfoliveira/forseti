package com.forsetijudge.core.contract

import com.forsetijudge.core.api.http.dto.request.announcement.CreateAnnouncementRequestBody
import com.forsetijudge.core.api.http.dto.request.attachment.SignedUploadAttachmentRequestDTO
import com.forsetijudge.core.api.http.dto.request.authentication.AuthenticateRootRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.authentication.AuthenticateToContestRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.clarification.AnswerClarificationRequestBody
import com.forsetijudge.core.api.http.dto.request.clarification.CreateClarificationRequestBody
import com.forsetijudge.core.api.http.dto.request.common.VersionRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.contest.CreateContestRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.contest.UpdateContestRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.printrequest.CreatePrintRequestRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.printrequest.UpdateStatusPrintRequestRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.submission.CreateSubmissionRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.submission.ResubmitSubmissionsRequestBodyDTO
import com.forsetijudge.core.api.http.dto.request.submission.UpdateAnswerSubmissionRequestBodyDTO
import com.forsetijudge.core.api.http.sse.SSE
import com.forsetijudge.core.api.http.sse.SSERoomBuilder
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Clarification
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.model.dashboard.AdminDashboard
import com.forsetijudge.core.domain.model.dashboard.AuditorDashboard
import com.forsetijudge.core.domain.model.dashboard.ContestantDashboard
import com.forsetijudge.core.domain.model.dashboard.JudgeDashboard
import com.forsetijudge.core.domain.model.dashboard.SpectatorDashboard
import com.forsetijudge.core.domain.model.dashboard.StaffDashboard
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.dto.response.announcement.toResponseDTO
import com.forsetijudge.core.port.dto.response.attachment.toDownloadSignedResponseDTO
import com.forsetijudge.core.port.dto.response.attachment.toResponseDTO
import com.forsetijudge.core.port.dto.response.attachment.toUploadSignedResponseDTO
import com.forsetijudge.core.port.dto.response.balloon.toResponseDTO
import com.forsetijudge.core.port.dto.response.clarification.toResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.dto.response.dashboard.toResponseDTO
import com.forsetijudge.core.port.dto.response.execution.toResponseDTO
import com.forsetijudge.core.port.dto.response.leaderboard.toResponseDTO
import com.forsetijudge.core.port.dto.response.member.toResponseDTO
import com.forsetijudge.core.port.dto.response.member.toWithLoginResponseDTO
import com.forsetijudge.core.port.dto.response.printrequest.toResponseDTO
import com.forsetijudge.core.port.dto.response.problem.toResponseDTO
import com.forsetijudge.core.port.dto.response.problem.toWithTestCasesResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTOs
import com.forsetijudge.core.port.dto.response.submission.toWithCodeResponseDTO
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.Arguments
import org.junit.jupiter.params.provider.MethodSource
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider
import org.springframework.core.ResolvableType
import org.springframework.core.annotation.AnnotatedElementUtils
import org.springframework.core.type.filter.AnnotationTypeFilter
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import tools.jackson.databind.DeserializationFeature
import java.time.OffsetDateTime
import java.util.UUID
import kotlin.reflect.KClass

/**
 * Contract tests of the HTTP and SSE API consumed by the webapp, against the JSON Schemas in contracts/api. Core
 * produces the responses and SSE payloads and consumes the requests. SSE listener tests also assert every message
 * they capture with [ApiContract.assertSseMessage].
 */
class ApiContractTest {
    // Requests are read strictly here, so a property renamed on either side is caught
    private val strictMapper =
        ApiContract.objectMapper
            .rebuild()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build()

    @Test
    fun `schema examples satisfy their schemas`() {
        ApiContract.schemaPaths.forEach { path ->
            ApiContract.read(path).get("examples")?.forEach { ApiContract.assertValid(path, it) }
        }
    }

    @Test
    fun `enums match the contract`() {
        val defs = ApiContract.read("common.schema.json").get("\$defs")

        fun values(name: String): Set<String> {
            val enum = defs.get(name).get("enum")
            return (0 until enum.size()).map { enum.get(it).asString() }.toSet()
        }

        fun <E : Enum<E>> names(entries: List<E>) = entries.map { it.name }.toSet()

        assertEquals(names(Member.Type.entries), values("memberType"))
        assertEquals(names(Contest.AutoJudgeMode.entries), values("autoJudgeMode"))
        assertEquals(names(Submission.Language.entries), values("submissionLanguage"))
        assertEquals(names(Submission.Status.entries), values("submissionStatus"))
        assertEquals(names(Submission.Answer.entries), values("submissionAnswer"))
        assertEquals(names(PrintRequest.Status.entries), values("printRequestStatus"))
        assertEquals(names(Problem.CheckerType.entries), values("problemCheckerType"))
        assertEquals(names(Attachment.Context.entries), values("attachmentContext"))
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("responses")
    fun `produces responses valid against the contract`(
        path: String,
        response: Any,
    ) {
        ApiContract.assertValid(path, response)
    }

    @Test
    fun `every response schema is covered by a produced response`() {
        val covered = responses().map { it.get()[0] as String }.toSet()
        val schemas = ApiContract.schemaPaths.filter { it.startsWith("response/") || it.startsWith("sse/") }.toSet()

        assertEquals(schemas, covered)
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("requests")
    fun `consumes request examples of the contract`(
        path: String,
        type: KClass<*>,
    ) {
        val examples = ApiContract.read(path).get("examples").toList()

        examples.forEach { strictMapper.treeToValue(it, type.java) }
        assert(examples.isNotEmpty()) { "$path has no examples" }
    }

    @Test
    fun `every request schema is consumed by a request body`() {
        val covered = requests().map { it.get()[0] as String }.toSet()

        assertEquals(ApiContract.schemaPaths.filter { it.startsWith("request/") }.toSet(), covered)
    }

    @Test
    fun `endpoints match the controllers`() {
        val declared =
            ApiContract.read("endpoints.json").get("endpoints").associate { endpoint ->
                "${endpoint.get("method").asString()} ${endpoint.get("path").asString()}" to endpoint
            }

        val implemented = controllerEndpoints()

        assertEquals(declared.keys, implemented.keys, "contracts/api/endpoints.json does not match the controllers")
        implemented.forEach { (key, endpoint) ->
            val contract = declared.getValue(key)
            assertEquals(
                contract.get("request")?.asString()?.let(::title),
                endpoint.requestBody,
                "Request body of $key",
            )
            val response = contract.get("response")
            val expectedResponse =
                when {
                    contract.has("sse") -> "sse"
                    response == null || response.isNull -> null
                    response.isObject -> "List<${title(response.get("items").asString())}>"
                    else -> title(response.asString())
                }
            assertEquals(expectedResponse, endpoint.response, "Response body of $key")
            assertEquals(
                contract.get("query")?.propertyNames()?.toSet() ?: emptySet<String>(),
                endpoint.query,
                "Query parameters of $key",
            )
        }
    }

    @Test
    fun `sse rooms and events match the code`() {
        val rooms = ApiContract.read("sse.json").get("rooms")
        val id = UUID.randomUUID()
        val roomKinds =
            listOf(
                SSERoomBuilder.buildAdminDashboardRoom(id),
                SSERoomBuilder.buildJudgeDashboardRoom(id),
                SSERoomBuilder.buildStaffDashboardRoom(id),
                SSERoomBuilder.buildAuditorDashboardRoom(id),
                SSERoomBuilder.buildContestantDashboardRoom(id),
                SSERoomBuilder.buildSpectatorDashboardRoom(id),
                SSERoomBuilder.buildContestWaitingRoom(id),
                SSERoomBuilder.buildMemberPrivateRoom(id),
            ).map(ApiContract::roomKind)
                .toSet()
        val events = rooms.properties().flatMap { (_, room) -> room.propertyNames() }.toSet()
        val sseRooms =
            ApiContract
                .read("endpoints.json")
                .get("endpoints")
                .mapNotNull { it.get("sse")?.asString() }
                .toSet()

        assertEquals(roomKinds, rooms.propertyNames().toSet())
        assertEquals(roomKinds, sseRooms)
        assertEquals(SSE.entries.map { it.name }.toSet(), events)
    }

    private fun title(path: String): String = ApiContract.read(path).get("title").asString()

    private data class ControllerEndpoint(
        val requestBody: String?,
        val response: String?,
        val query: Set<String>,
    )

    private fun controllerEndpoints(): Map<String, ControllerEndpoint> {
        val scanner = ClassPathScanningCandidateComponentProvider(false)
        scanner.addIncludeFilter(AnnotationTypeFilter(RestController::class.java))

        return scanner
            .findCandidateComponents("com.forsetijudge.core.api.http")
            .map { Class.forName(it.beanClassName) }
            .flatMap { controller ->
                val prefix = controller.getAnnotation(RequestMapping::class.java)?.value?.singleOrNull() ?: ""
                controller.declaredMethods.mapNotNull { method ->
                    val mapping =
                        AnnotatedElementUtils.findMergedAnnotation(method, RequestMapping::class.java)
                            ?: return@mapNotNull null
                    val key = "${mapping.method.single().name} $prefix${mapping.value.single()}"
                    val requestBody =
                        method.parameters
                            .singleOrNull { it.isAnnotationPresent(RequestBody::class.java) }
                            ?.type
                            ?.simpleName
                    val query =
                        method.parameters
                            .mapNotNull { parameter ->
                                parameter
                                    .getAnnotation(
                                        RequestParam::class.java,
                                    )?.let { it.name.ifEmpty { it.value }.ifEmpty { parameter.name } }
                            }.toSet()
                    key to ControllerEndpoint(requestBody, responseOf(ResolvableType.forMethodReturnType(method)), query)
                }
            }.toMap()
    }

    private fun responseOf(type: ResolvableType): String? {
        if (type.resolve() == SseEmitter::class.java) return "sse"
        val body = if (type.resolve() == ResponseEntity::class.java) type.getGeneric(0) else type
        return when (val bodyClass = body.resolve()) {
            Void::class.java -> null
            List::class.java -> "List<${body.getGeneric(0).resolve()!!.simpleName}>"
            else -> bodyClass!!.simpleName
        }
    }

    companion object {
        private val now = OffsetDateTime.now()

        @JvmStatic
        fun requests(): List<Arguments> =
            listOf(
                Arguments.of("request/authenticate-root.schema.json", AuthenticateRootRequestBodyDTO::class),
                Arguments.of("request/authenticate-to-contest.schema.json", AuthenticateToContestRequestBodyDTO::class),
                Arguments.of("request/signed-upload-attachment.schema.json", SignedUploadAttachmentRequestDTO::class),
                Arguments.of("request/create-announcement.schema.json", CreateAnnouncementRequestBody::class),
                Arguments.of("request/create-clarification.schema.json", CreateClarificationRequestBody::class),
                Arguments.of("request/answer-clarification.schema.json", AnswerClarificationRequestBody::class),
                Arguments.of("request/create-contest.schema.json", CreateContestRequestBodyDTO::class),
                Arguments.of("request/update-contest.schema.json", UpdateContestRequestBodyDTO::class),
                Arguments.of("request/create-submission.schema.json", CreateSubmissionRequestBodyDTO::class),
                Arguments.of("request/update-answer-submission.schema.json", UpdateAnswerSubmissionRequestBodyDTO::class),
                Arguments.of("request/resubmit-submissions.schema.json", ResubmitSubmissionsRequestBodyDTO::class),
                Arguments.of("request/create-print-request.schema.json", CreatePrintRequestRequestBodyDTO::class),
                Arguments.of("request/update-status-print-request.schema.json", UpdateStatusPrintRequestRequestBodyDTO::class),
                Arguments.of("request/version.schema.json", VersionRequestBodyDTO::class),
            )

        /** Every response schema, with values covering its optional and nullable fields. */
        @JvmStatic
        fun responses(): List<Arguments> {
            val contest =
                MockEntityFactory.contest(
                    autoFreezeAt = now.plusMinutes(30),
                    frozenAt = now,
                    ipCIDRs = listOf("10.0.0.0/8"),
                )
            val unfrozenContest = MockEntityFactory.contest()
            val root = MockEntityFactory.member(type = Member.Type.ROOT)
            val contestant = MockEntityFactory.member(contest = contest, ip = "10.0.0.1")
            val judge = MockEntityFactory.member(contest = contest, type = Member.Type.JUDGE)
            val problem = MockEntityFactory.problem(contest = contest)
            val floatProblem =
                MockEntityFactory.problem(
                    contest = contest,
                    letter = 'B',
                    checkerType = Problem.CheckerType.FLOAT,
                    floatTolerance = 1e-6,
                )
            val contestMembers = listOf(contestant, judge)

            val judging =
                MockEntityFactory.submission(
                    member = contestant,
                    problem = problem,
                    status = Submission.Status.JUDGING,
                    answer = null,
                )
            val judged = MockEntityFactory.submission(member = contestant, problem = problem)
            val execution =
                Execution(
                    submission = judged,
                    answer = Submission.Answer.WRONG_ANSWER,
                    totalTestCases = 10,
                    acceptedTestCases = 3,
                    maxCpuTimeMs = 120,
                    maxClockTimeMs = 150,
                    maxPeakMemoryKb = 4096,
                    output =
                        MockEntityFactory.attachment(
                            contest = contest,
                            context = Attachment.Context.EXECUTION_OUTPUT,
                        ),
                )
            val compilationError =
                Execution(submission = judged, answer = Submission.Answer.COMPILATION_ERROR, acceptedTestCases = 0)
            val executions = listOf(execution, compilationError)
            val submissions = listOf(judging, judged)

            val announcement = MockEntityFactory.announcement(contest = contest, member = root)
            val answered = MockEntityFactory.clarification(contest = contest, problem = problem, isPublic = true)
            val unanswered =
                MockEntityFactory.clarification(
                    contest = contest,
                    answer = null,
                    questionMember = contestant,
                )
            val answeredByRoot =
                MockEntityFactory.clarification(
                    contest = contest,
                    answer = Clarification.Answer(member = root, text = "No."),
                )
            val clarifications = listOf(answered, unanswered, answeredByRoot)
            val printRequest = MockEntityFactory.printRequest(contest = contest, member = contestant)

            val acceptedCell =
                MockModelFactory.leaderboardCell(
                    memberId = contestant.id,
                    problemId = problem.id,
                    isAccepted = true,
                    acceptedAt = now,
                    wrongSubmissions = 1,
                    penalty = 21,
                )
            val pendingCell = MockModelFactory.leaderboardCell(memberId = contestant.id, problemId = floatProblem.id)
            val leaderboard =
                MockModelFactory.leaderboard(
                    contestId = contest.id,
                    rows =
                        listOf(
                            MockModelFactory.leaderboardRow(
                                memberId = contestant.id,
                                score = 1,
                                penalty = 21,
                                latestAcceptedMinute = 1,
                                cells = listOf(acceptedCell, pendingCell),
                            ),
                            MockModelFactory.leaderboardRow(
                                overallRank = 2,
                                rank = null,
                                memberType = Member.Type.UNOFFICIAL_CONTESTANT,
                            ),
                        ),
                )
            val frozenLeaderboard = MockModelFactory.leaderboard(contestId = contest.id, isFrozen = true)
            val members = listOf(root, contestant, judge)
            val problems = listOf(problem, floatProblem)
            val announcements = listOf(announcement)
            val printRequests = listOf(printRequest)
            val balloon = MockEntityFactory.balloon(contest = contest, member = contestant, problem = problem, submission = judged)
            val deliveredBalloon =
                MockEntityFactory.balloon(contest = contest, member = contestant, problem = floatProblem, deliveredAt = now)
            val balloons = listOf(balloon, deliveredBalloon)

            fun args(
                path: String,
                vararg values: Any,
            ) = values.map { Arguments.of(path, it) }

            val r = "response/"
            return listOf(
                args(r + "attachment.schema.json", problem.description.toResponseDTO()),
                args(r + "signed-upload-attachment.schema.json", problem.description.toUploadSignedResponseDTO("https://upload")),
                args(r + "signed-download-attachment.schema.json", problem.description.toDownloadSignedResponseDTO("https://download")),
                args(r + "contest.schema.json", contest.toResponseDTO(), unfrozenContest.toResponseDTO()),
                args(
                    r + "contest-with-members-and-problems.schema.json",
                    contest.toWithMembersAndProblemsResponseDTO(contestMembers, problems),
                    unfrozenContest.toWithMembersAndProblemsResponseDTO(emptyList(), emptyList()),
                ),
                args(r + "member.schema.json", contestant.toResponseDTO(), root.toResponseDTO()),
                args(r + "member-with-login.schema.json", contestant.toWithLoginResponseDTO(), judge.toWithLoginResponseDTO()),
                args(r + "problem.schema.json", problem.toResponseDTO()),
                args(
                    r + "problem-with-test-cases.schema.json",
                    problem.toWithTestCasesResponseDTO(),
                    floatProblem.toWithTestCasesResponseDTO(),
                ),
                args(r + "execution.schema.json", execution.toResponseDTO(), compilationError.toResponseDTO()),
                args(r + "submission.schema.json", judging.toResponseDTO(), judged.toResponseDTO()),
                args(r + "submission-with-code.schema.json", judging.toWithCodeResponseDTO(), judged.toWithCodeResponseDTO()),
                args(
                    r + "submission-with-code-and-executions.schema.json",
                    judging.toWithCodeAndExecutionResponseDTO(emptyList()),
                    judged.toWithCodeAndExecutionResponseDTO(executions),
                ),
                args(r + "announcement.schema.json", announcement.toResponseDTO()),
                args(r + "clarification.schema.json", *clarifications.map { it.toResponseDTO() }.toTypedArray()),
                args(r + "print-request.schema.json", printRequest.toResponseDTO()),
                args(r + "balloon.schema.json", *balloons.map { it.toResponseDTO() }.toTypedArray()),
                args(r + "leaderboard-cell.schema.json", acceptedCell.toResponseDTO(), pendingCell.toResponseDTO()),
                args(r + "leaderboard.schema.json", leaderboard.toResponseDTO(), frozenLeaderboard.toResponseDTO()),
                args(
                    r + "session.schema.json",
                    MockModelFactory.session(),
                    MockModelFactory.session(contestId = null, member = MockModelFactory.sessionMember(type = Member.Type.ROOT)),
                ),
                args(
                    r + "admin-dashboard.schema.json",
                    AdminDashboard(
                        contest,
                        frozenLeaderboard,
                        leaderboard,
                        members,
                        problems,
                        submissions,
                        executions,
                        announcements,
                        clarifications,
                        printRequests,
                        balloons,
                    ).toResponseDTO(),
                ),
                args(
                    r + "auditor-dashboard.schema.json",
                    AuditorDashboard(
                        contest,
                        frozenLeaderboard,
                        leaderboard,
                        members,
                        problems,
                        submissions,
                        executions,
                        announcements,
                        clarifications,
                        printRequests,
                        balloons,
                    ).toResponseDTO(),
                ),
                args(
                    r + "judge-dashboard.schema.json",
                    JudgeDashboard(
                        contest,
                        frozenLeaderboard,
                        leaderboard,
                        members,
                        problems,
                        submissions,
                        executions,
                        announcements,
                        clarifications,
                    ).toResponseDTO(),
                ),
                args(
                    r + "staff-dashboard.schema.json",
                    StaffDashboard(
                        contest,
                        frozenLeaderboard,
                        leaderboard,
                        members,
                        problems,
                        submissions,
                        announcements,
                        clarifications,
                        printRequests,
                        balloons,
                    ).toResponseDTO(),
                ),
                args(
                    r + "contestant-dashboard.schema.json",
                    ContestantDashboard(
                        contest,
                        leaderboard,
                        members,
                        problems,
                        submissions,
                        listOf(judged),
                        announcements,
                        clarifications,
                        printRequests,
                    ).toResponseDTO(),
                ),
                args(
                    r + "spectator-dashboard.schema.json",
                    SpectatorDashboard(contest, leaderboard, members, problems, submissions, announcements, clarifications)
                        .toResponseDTO(),
                ),
                args(
                    "sse/contest-updated.schema.json",
                    mapOf("slug" to contest.slug, "memberId" to root.id),
                ),
                args(
                    "sse/contest-unfrozen-admin.schema.json",
                    mapOf(
                        "contest" to contest.toWithMembersAndProblemsResponseDTO(contestMembers, problems),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to submissions.toWithCodeAndExecutionResponseDTOs(executions),
                    ),
                ),
                args(
                    "sse/contest-unfrozen-judge.schema.json",
                    mapOf(
                        "contest" to contest.toResponseDTO(),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to submissions.toWithCodeAndExecutionResponseDTOs(executions),
                    ),
                ),
                args(
                    "sse/contest-unfrozen-staff.schema.json",
                    mapOf(
                        "contest" to contest.toResponseDTO(),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to submissions.map { it.toWithCodeResponseDTO() },
                    ),
                ),
                args(
                    "sse/contest-unfrozen-public.schema.json",
                    mapOf(
                        "contest" to contest.toResponseDTO(),
                        "leaderboard" to leaderboard.toResponseDTO(),
                        "submissions" to submissions.map { it.toResponseDTO() },
                    ),
                ),
            ).flatten()
        }
    }
}

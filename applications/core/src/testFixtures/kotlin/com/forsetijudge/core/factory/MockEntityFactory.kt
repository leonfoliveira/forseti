package com.forsetijudge.core.factory

import com.forsetijudge.core.domain.entity.Announcement
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Balloon
import com.forsetijudge.core.domain.entity.Clarification
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import java.time.OffsetDateTime
import java.util.UUID

object MockEntityFactory {
    fun contest(
        id: UUID = UUID.randomUUID(),
        slug: String = "sample-contest",
        createdAt: OffsetDateTime = OffsetDateTime.now(),
        languages: List<Submission.Language> = listOf(Submission.Language.CPP_17),
        startAt: OffsetDateTime = OffsetDateTime.now().minusHours(1),
        endAt: OffsetDateTime = OffsetDateTime.now().plusHours(1),
        autoFreezeAt: OffsetDateTime? = null,
        frozenAt: OffsetDateTime? = null,
        pausedAt: OffsetDateTime? = null,
        ipCIDRs: List<String> = emptyList(),
        settings: Contest.Settings = Contest.Settings(),
    ) = Contest(
        id = id,
        createdAt = createdAt,
        slug = slug,
        title = "Sample contest",
        languages = languages,
        startAt = startAt,
        endAt = endAt,
        autoFreezeAt = autoFreezeAt,
        frozenAt = frozenAt,
        pausedAt = pausedAt,
        ipCIDRs = ipCIDRs,
        settings = settings,
    )

    fun member(
        id: UUID = UUID.randomUUID(),
        contest: Contest? = null,
        type: Member.Type = Member.Type.CONTESTANT,
        name: String = "Sample member",
        login: String = "sample-login",
        ip: String? = null,
    ) = Member(
        id = id,
        contest = contest,
        type = type,
        name = name,
        login = login,
        password = "sample-password",
        ip = ip,
    )

    fun attachment(
        id: UUID = UUID.randomUUID(),
        contest: Contest = contest(),
        member: Member = member(contest = contest),
        filename: String = "sample.txt",
        contentType: String = "text/plain",
        context: Attachment.Context = Attachment.Context.PROBLEM_DESCRIPTION,
        isCommited: Boolean = false,
    ) = Attachment(
        id = id,
        contest = contest,
        member = member,
        filename = filename,
        contentType = contentType,
        context = context,
        isCommited = isCommited,
    )

    fun problem(
        id: UUID = UUID.randomUUID(),
        contest: Contest = contest(),
        letter: Char = 'A',
        color: String = "#123456",
        description: Attachment = attachment(contest = contest),
        testCases: Attachment = attachment(contest = contest, context = Attachment.Context.PROBLEM_TEST_CASES),
        checkerType: Problem.CheckerType = Problem.CheckerType.TOKENS,
        floatTolerance: Double? = null,
        checker: Attachment? = null,
        checkerLanguage: Submission.Language? = null,
    ) = Problem(
        id = id,
        contest = contest,
        letter = letter,
        color = color,
        title = "Sample problem",
        description = description,
        timeLimitMs = 1000,
        memoryLimitMb = 256,
        testCases = testCases,
        checkerType = checkerType,
        floatTolerance = floatTolerance,
        checker = checker,
        checkerLanguage = checkerLanguage,
    )

    fun submission(
        id: UUID = UUID.randomUUID(),
        createdAt: OffsetDateTime = OffsetDateTime.now(),
        member: Member = member(),
        problem: Problem = problem(contest = member.contest ?: contest()),
        status: Submission.Status = Submission.Status.JUDGED,
        answer: Submission.Answer? = Submission.Answer.WRONG_ANSWER,
    ) = Submission(
        id = id,
        createdAt = createdAt,
        contest = problem.contest,
        member = member,
        problem = problem,
        language = Submission.Language.CPP_17,
        status = status,
        answer = answer,
        code = attachment(contest = problem.contest, member = member, context = Attachment.Context.SUBMISSION_CODE),
    )

    fun execution(
        id: UUID = UUID.randomUUID(),
        createdAt: OffsetDateTime = OffsetDateTime.now(),
        submission: Submission = submission(),
        answer: Submission.Answer = Submission.Answer.WRONG_ANSWER,
    ) = Execution(
        id = id,
        createdAt = createdAt,
        submission = submission,
        answer = answer,
        totalTestCases = 2,
        acceptedTestCases = 1,
        output =
            attachment(
                contest = submission.contest,
                member = submission.member,
                context = Attachment.Context.EXECUTION_OUTPUT,
            ),
    )

    fun announcement(
        id: UUID = UUID.randomUUID(),
        createdAt: OffsetDateTime = OffsetDateTime.now(),
        contest: Contest = contest(),
        member: Member = member(contest = contest),
        text: String = "Sample announcement",
    ) = Announcement(
        id = id,
        createdAt = createdAt,
        contest = contest,
        member = member,
        text = text,
    )

    fun clarification(
        id: UUID = UUID.randomUUID(),
        contest: Contest = contest(),
        problem: Problem? = null,
        questionMember: Member = member(contest = contest),
        questionText: String = "Sample clarification",
        answer: Clarification.Answer? =
            Clarification.Answer(
                member = member(contest = contest, type = Member.Type.ADMIN),
                text = "Sample answer",
            ),
        isPublic: Boolean = false,
    ) = Clarification(
        id = id,
        contest = contest,
        problem = problem,
        member = questionMember,
        text = questionText,
        answer = answer,
        isPublic = isPublic,
    )

    fun printRequest(
        id: UUID = UUID.randomUUID(),
        contest: Contest = contest(),
        member: Member = member(contest = contest),
        attachment: Attachment =
            attachment(
                contest = contest,
                member = member,
                context = Attachment.Context.SUBMISSION_CODE,
                isCommited = true,
            ),
        status: PrintRequest.Status = PrintRequest.Status.PENDING,
    ) = PrintRequest(
        id = id,
        contest = contest,
        member = member,
        attachment = attachment,
        status = status,
    )

    fun balloon(
        id: UUID = UUID.randomUUID(),
        contest: Contest = contest(),
        member: Member = member(contest = contest),
        problem: Problem = problem(contest = contest),
        submission: Submission =
            submission(member = member, problem = problem, answer = Submission.Answer.ACCEPTED),
        deliveredAt: OffsetDateTime? = null,
        version: Long = 1L,
    ) = Balloon(
        id = id,
        contest = contest,
        member = member,
        problem = problem,
        submission = submission,
        deliveredAt = deliveredAt,
        version = version,
    )
}

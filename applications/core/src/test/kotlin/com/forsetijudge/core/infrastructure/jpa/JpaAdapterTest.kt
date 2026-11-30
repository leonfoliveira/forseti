package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.testcontainer.TestContainerFloci
import java.time.OffsetDateTime
import java.util.UUID
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.testcontainers.junit.jupiter.Testcontainers

/**
 * Base class for JPA adapter integration tests. Tests share a single database, so every fixture is created with
 * unique slugs and logins and each test is expected to scope its assertions to the data it created.
 */
@Testcontainers
@SpringBootTest
abstract class JpaAdapterTest : TestContainerFloci() {
    @Autowired
    private lateinit var fixtureContestRepository: ContestRepository

    @Autowired
    private lateinit var fixtureMemberRepository: MemberRepository

    @Autowired
    private lateinit var fixtureProblemRepository: ProblemRepository

    @Autowired
    private lateinit var fixtureSubmissionRepository: SubmissionRepository

    protected fun uniqueName(): String = UUID.randomUUID().toString()

    protected fun persistContest(): Contest = fixtureContestRepository.save(MockEntityFactory.contest(slug = uniqueName()))

    protected fun persistMember(
        contest: Contest?,
        type: Member.Type = Member.Type.CONTESTANT,
    ): Member = fixtureMemberRepository.save(MockEntityFactory.member(contest = contest, type = type, login = uniqueName()))

    protected fun persistProblem(
        contest: Contest,
        owner: Member = persistMember(contest, Member.Type.ADMIN),
        letter: Char = 'A',
    ): Problem =
        fixtureProblemRepository.save(
            MockEntityFactory.problem(
                contest = contest,
                letter = letter,
                description = MockEntityFactory.attachment(contest = contest, member = owner),
                testCases =
                    MockEntityFactory.attachment(
                        contest = contest,
                        member = owner,
                        context = Attachment.Context.PROBLEM_TEST_CASES,
                    ),
            ),
        )

    protected fun persistSubmission(
        member: Member,
        problem: Problem,
        status: Submission.Status = Submission.Status.JUDGED,
        updatedAt: OffsetDateTime = OffsetDateTime.now(),
    ): Submission {
        val submission = MockEntityFactory.submission(member = member, problem = problem, status = status)
        submission.updatedAt = updatedAt
        return fixtureSubmissionRepository.save(submission)
    }
}

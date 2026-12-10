package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.time.OffsetDateTime

class JpaExecutionRepositoryAdapterTest(
    private val adapter: JpaExecutionRepositoryAdapter,
) : JpaAdapterTest() {
    @Test
    fun `save persists the execution`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val submission = persistSubmission(member, persistProblem(contest))
        val execution =
            Execution(
                submission = submission,
                answer = Submission.Answer.ACCEPTED,
                totalTestCases = 3,
                acceptedTestCases = 3,
                output = MockEntityFactory.attachment(contest = contest, member = member, context = Attachment.Context.EXECUTION_OUTPUT),
            )

        val saved = adapter.save(execution)

        assertEquals(execution.id, adapter.findById(saved.id)?.id)
    }

    @Test
    fun `findAllBySubmissionId returns the submission executions ordered by creation without deleted ones`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val submission = persistSubmission(member, problem)
        val now = OffsetDateTime.now()
        val second = adapter.save(MockEntityFactory.execution(submission = submission, createdAt = now.plusSeconds(1)))
        val first = adapter.save(MockEntityFactory.execution(submission = submission, createdAt = now))
        adapter.save(MockEntityFactory.execution(submission = submission, createdAt = now)).also { adapter.delete(it) }
        adapter.save(MockEntityFactory.execution(submission = persistSubmission(member, problem)))

        val executions = adapter.findAllBySubmissionId(submission.id)

        assertEquals(listOf(first.id, second.id), executions.map { it.id })
        assertEquals(first.output?.id, executions.first().output?.id)
    }

    @Test
    fun `findAllBySubmissionIdIn returns the executions of the given submissions ordered by creation`() {
        val contest = persistContest()
        val member = persistMember(contest)
        val problem = persistProblem(contest)
        val submission = persistSubmission(member, problem)
        val otherSubmission = persistSubmission(member, problem)
        val now = OffsetDateTime.now()
        val second = adapter.save(MockEntityFactory.execution(submission = submission, createdAt = now.plusSeconds(1)))
        val first = adapter.save(MockEntityFactory.execution(submission = otherSubmission, createdAt = now))
        adapter.save(MockEntityFactory.execution(submission = persistSubmission(member, problem)))

        val executions = adapter.findAllBySubmissionIdIn(listOf(submission.id, otherSubmission.id))

        assertEquals(listOf(first.id, second.id), executions.map { it.id })
        assertEquals(emptyList<Any>(), adapter.findAllBySubmissionIdIn(emptyList()))
    }
}

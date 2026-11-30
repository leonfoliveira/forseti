package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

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
                details = MockEntityFactory.attachment(contest = contest, member = member, context = Attachment.Context.EXECUTION_DETAILS),
            )

        val saved = adapter.save(execution)

        assertEquals(execution.id, adapter.findById(saved.id)?.id)
    }
}

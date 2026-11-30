package com.forsetijudge.core.infrastructure.jpa

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.util.UUID

class JpaProblemRepositoryAdapterTest(
    private val adapter: JpaProblemRepositoryAdapter,
) : JpaAdapterTest() {
    @Test
    fun `findByIdAndContestId returns the problem only within its contest`() {
        val contest = persistContest()
        val problem = persistProblem(contest)
        val deleted = persistProblem(contest, letter = 'B').also { adapter.delete(it) }

        assertEquals(problem.id, adapter.findByIdAndContestId(problem.id, contest.id)?.id)
        assertNull(adapter.findByIdAndContestId(problem.id, UUID.randomUUID()))
        assertNull(adapter.findByIdAndContestId(deleted.id, contest.id))
    }
}

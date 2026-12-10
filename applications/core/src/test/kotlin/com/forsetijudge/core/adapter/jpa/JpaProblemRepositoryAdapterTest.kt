package com.forsetijudge.core.adapter.jpa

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

    @Test
    fun `findAllByContestId returns the contest problems ordered by letter without deleted ones`() {
        val contest = persistContest()
        val problemC = persistProblem(contest, letter = 'C')
        val problemA = persistProblem(contest, letter = 'A')
        persistProblem(contest, letter = 'B').also { adapter.delete(it) }
        persistProblem(persistContest(), letter = 'D')

        val problems = adapter.findAllByContestId(contest.id)

        assertEquals(listOf(problemA.id, problemC.id), problems.map { it.id })
        assertEquals(problemA.testCases.id, problems.first().testCases.id)
    }
}

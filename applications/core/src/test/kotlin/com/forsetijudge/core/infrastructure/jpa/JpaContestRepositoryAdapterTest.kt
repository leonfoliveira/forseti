package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.time.OffsetDateTime
import java.util.UUID

class JpaContestRepositoryAdapterTest(
    private val adapter: JpaContestRepositoryAdapter,
) : JpaAdapterTest() {
    @Test
    fun `findBySlug returns only the active contest with the slug`() {
        val contest = persistContest()
        persistContest()
        val deleted = persistContest().also { adapter.delete(it) }

        assertEquals(contest.id, adapter.findBySlug(contest.slug)?.id)
        assertNull(adapter.findBySlug(deleted.slug))
        assertNull(adapter.findBySlug(uniqueName()))
    }

    @Test
    fun `allows reusing the slug of a deleted contest`() {
        val deleted = persistContest().also { adapter.delete(it) }

        val contest = adapter.save(MockEntityFactory.contest(slug = deleted.slug))

        assertEquals(contest.id, adapter.findBySlug(deleted.slug)?.id)
    }

    @Test
    fun `existsBySlug tells whether an active contest uses the slug`() {
        val contest = persistContest()
        val deleted = persistContest().also { adapter.delete(it) }

        assertTrue(adapter.existsBySlug(contest.slug))
        assertFalse(adapter.existsBySlug(deleted.slug))
        assertFalse(adapter.existsBySlug(uniqueName()))
    }

    @Test
    fun `existsBySlugAndIdNot ignores the contest with the given id`() {
        val contest = persistContest()

        assertFalse(adapter.existsBySlugAndIdNot(contest.slug, contest.id))
        assertTrue(adapter.existsBySlugAndIdNot(contest.slug, UUID.randomUUID()))
        assertFalse(adapter.existsBySlugAndIdNot(uniqueName(), UUID.randomUUID()))
    }

    @Test
    fun `findAllOrdersByCreatedAt returns active contests ordered by creation`() {
        val now = OffsetDateTime.now()
        val newest = adapter.save(MockEntityFactory.contest(slug = uniqueName(), createdAt = now))
        val oldest = adapter.save(MockEntityFactory.contest(slug = uniqueName(), createdAt = now.minusDays(2)))
        val middle = adapter.save(MockEntityFactory.contest(slug = uniqueName(), createdAt = now.minusDays(1)))
        val deleted = persistContest().also { adapter.delete(it) }

        val ids = adapter.findAllOrdersByCreatedAt().map { it.id }

        val expected = listOf(oldest.id, middle.id, newest.id)
        assertEquals(expected, ids.filter { it in expected })
        assertFalse(ids.contains(deleted.id))
    }
}

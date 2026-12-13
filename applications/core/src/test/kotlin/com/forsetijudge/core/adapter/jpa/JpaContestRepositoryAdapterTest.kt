package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.TransactionDefinition
import org.springframework.transaction.support.TransactionTemplate
import java.time.OffsetDateTime
import java.util.UUID
import java.util.concurrent.CompletableFuture
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class JpaContestRepositoryAdapterTest(
    private val adapter: JpaContestRepositoryAdapter,
    transactionManager: PlatformTransactionManager,
) : JpaAdapterTest() {
    private val transaction = TransactionTemplate(transactionManager)
    private val newTransaction =
        TransactionTemplate(transactionManager).apply {
            propagationBehavior = TransactionDefinition.PROPAGATION_REQUIRES_NEW
        }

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

    @Test
    fun `findByIdForUpdate returns only the active contest`() {
        val contest = persistContest()
        val deleted = persistContest().also { adapter.delete(it) }

        transaction.executeWithoutResult {
            assertEquals(contest.id, adapter.findByIdForUpdate(contest.id)?.id)
            assertNull(adapter.findByIdForUpdate(deleted.id))
        }
    }

    @Test
    fun `lockForShare re-reads the freeze committed after the contest was loaded`() {
        val contest = persistContest()

        transaction.executeWithoutResult {
            val loaded = adapter.findById(contest.id)!!
            assertNull(loaded.frozenAt)
            newTransaction.executeWithoutResult {
                val other = adapter.findById(contest.id)!!
                other.frozenAt = OffsetDateTime.now()
                adapter.save(other)
            }

            adapter.lockForShare(loaded)

            assertTrue(loaded.frozenAt != null)
        }
    }

    @Test
    fun `findByIdForUpdate waits for a transaction holding the shared lock`() {
        val contest = persistContest()
        val isLocked = CountDownLatch(1)
        var releasedAt = 0L

        val holder =
            CompletableFuture.runAsync {
                transaction.executeWithoutResult {
                    adapter.lockForShare(adapter.findById(contest.id)!!)
                    isLocked.countDown()
                    Thread.sleep(500)
                    releasedAt = System.nanoTime()
                }
            }
        assertTrue(isLocked.await(10, TimeUnit.SECONDS))
        val acquiredAt =
            transaction.execute {
                adapter.findByIdForUpdate(contest.id)
                System.nanoTime()
            }!!
        holder.get(10, TimeUnit.SECONDS)

        assertTrue(acquiredAt >= releasedAt)
    }
}

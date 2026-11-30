package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Announcement
import com.forsetijudge.core.factory.MockEntityFactory
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

/**
 * Covers the operations inherited from [JpaBaseRepositoryAdapter] through the announcement adapter.
 */
class JpaBaseRepositoryAdapterTest(
    private val adapter: JpaAnnouncementRepositoryAdapter,
) : JpaAdapterTest() {
    private fun announcement(text: String = "Sample announcement"): Announcement {
        val contest = persistContest()
        val member = persistMember(contest)
        return MockEntityFactory.announcement(contest = contest, member = member, text = text)
    }

    @Test
    fun `save persists the entity`() {
        val saved = adapter.save(announcement("Hello"))

        val found = adapter.findById(saved.id)
        assertNotNull(found)
        assertEquals("Hello", found!!.text)
    }

    @Test
    fun `saveAll persists all entities`() {
        val saved = adapter.saveAll(listOf(announcement("First"), announcement("Second")))

        assertEquals(listOf("First", "Second"), saved.map { adapter.findById(it.id)!!.text })
    }

    @Test
    fun `delete soft deletes the entity`() {
        val saved = adapter.save(announcement())

        adapter.delete(saved)

        assertNull(adapter.findById(saved.id))
    }

    @Test
    fun `deleteAll soft deletes all entities`() {
        val saved = adapter.saveAll(listOf(announcement(), announcement()))

        adapter.deleteAll(saved)

        saved.forEach { assertNull(adapter.findById(it.id)) }
    }

    @Test
    fun `findById returns null for unknown ids`() {
        assertNull(adapter.findById(UUID.randomUUID()))
    }
}

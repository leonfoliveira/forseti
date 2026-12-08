package com.forsetijudge.core.domain.model

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.util.IdGenerator
import java.time.OffsetDateTime
import java.util.UUID

data class Session(
    val id: UUID = IdGenerator.getUUID(),
    val contestId: UUID? = null,
    val member: Member,
    val csrfToken: UUID = IdGenerator.getUUID(),
    val expiresAt: OffsetDateTime,
) {
    data class Member(
        val id: UUID,
        val type: Member.Type,
        val name: String,
    )

    fun isExpired(now: OffsetDateTime): Boolean = expiresAt.isBefore(now)
}

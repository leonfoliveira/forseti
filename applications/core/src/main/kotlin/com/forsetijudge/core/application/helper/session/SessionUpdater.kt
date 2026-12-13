package com.forsetijudge.core.application.helper.session

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Session
import com.forsetijudge.core.port.output.cache.SessionCache
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component

@Component
class SessionUpdater(
    private val sessionCache: SessionCache,
) {
    private val logger = SafeLogger(this::class)

    /**
     * Rewrites the session of a member with their current type and name, keeping its id, CSRF token and expiration,
     * so a change made by an administrator takes effect on the member's next request.
     *
     * @param member The member whose session is updated. Nothing happens if they have no session.
     */
    fun updateMember(member: Member) {
        val session = sessionCache.getByMemberId(member.id)
        if (session == null) {
            logger.info("Member with id: ${member.id} has no session to update")
            return
        }

        logger.info("Updating session of member with id: ${member.id}")
        sessionCache.cache(
            session.copy(
                member =
                    Session.Member(
                        id = member.id,
                        type = member.type,
                        name = member.name,
                    ),
            ),
        )
    }
}

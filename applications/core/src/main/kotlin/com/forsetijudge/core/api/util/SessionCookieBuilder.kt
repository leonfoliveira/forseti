package com.forsetijudge.core.api.util

import com.forsetijudge.core.domain.model.Session
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.stereotype.Service
import java.time.Duration

@Service
class SessionCookieBuilder(
    private val cookieBuilder: CookieBuilder,
    private val dateTimeUtil: DateTimeUtil,
) {
    companion object {
        const val SESSION_COOKIE_NAME = "session_id"
    }

    /**
     * Builds a session cookie string for the given session.
     *
     * @param session The session for which to build the cookie.
     * @return The session cookie string.
     */
    fun buildCookie(session: Session): String =
        cookieBuilder
            .from(SESSION_COOKIE_NAME, session.id.toString())
            .maxAge(Duration.between(dateTimeUtil.now(), session.expiresAt))
            .build()
            .toString()

    /**
     * Builds a cookie string that clears the session cookie.
     *
     * @return The clear session cookie string.
     */
    fun buildCleanCookie(): String =
        cookieBuilder
            .clean(SESSION_COOKIE_NAME)
            .build()
            .toString()
}

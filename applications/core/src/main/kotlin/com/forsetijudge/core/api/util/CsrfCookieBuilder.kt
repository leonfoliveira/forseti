package com.forsetijudge.core.api.util

import com.forsetijudge.core.domain.model.Session
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.stereotype.Service
import java.time.Duration

@Service
class CsrfCookieBuilder(
    private val cookieBuilder: CookieBuilder,
    private val dateTimeUtil: DateTimeUtil,
) {
    companion object {
        const val CSRF_COOKIE_NAME = "csrf_token"
    }

    /**
     * Builds a CSRF token cookie string for the given session.
     *
     * @param session The session for which to build the CSRF token cookie.
     * @return The CSRF token cookie string.
     */
    fun buildCookie(session: Session): String =
        cookieBuilder
            .from(CSRF_COOKIE_NAME, session.csrfToken.toString())
            .maxAge(Duration.between(dateTimeUtil.now(), session.expiresAt))
            .httpOnly(false)
            .build()
            .toString()

    /**
     * Builds a cookie string that clears the CSRF token cookie.
     *
     * @return The clear CSRF token cookie string.
     */
    fun buildCleanCookie(): String =
        cookieBuilder
            .clean(CSRF_COOKIE_NAME)
            .httpOnly(false)
            .build()
            .toString()
}

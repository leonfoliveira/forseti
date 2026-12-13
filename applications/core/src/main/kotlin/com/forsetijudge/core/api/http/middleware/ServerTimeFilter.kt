package com.forsetijudge.core.api.http.middleware

import com.forsetijudge.core.util.DateTimeUtil
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter

/**
 * Adds the server's current time, in milliseconds since epoch, to every response as [HEADER], so clients can follow
 * the contest schedule with the server clock instead of their own, which may be wrong.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class ServerTimeFilter(
    private val dateTimeUtil: DateTimeUtil,
) : OncePerRequestFilter() {
    companion object {
        const val HEADER = "X-Server-Time"
    }

    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        filterChain: FilterChain,
    ) {
        response.setHeader(
            HEADER,
            dateTimeUtil
                .now()
                .toInstant()
                .toEpochMilli()
                .toString(),
        )
        filterChain.doFilter(request, response)
    }
}

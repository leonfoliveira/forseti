package com.forsetijudge.core.api.http.middleware

import com.forsetijudge.core.util.TestDateTimeUtil
import jakarta.servlet.FilterChain
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.mock.web.MockHttpServletResponse
import java.time.OffsetDateTime

class ServerTimeFilterTest {
    @Test
    fun `adds the server time to the response`() {
        val now = OffsetDateTime.parse("2026-01-01T12:00:00.123Z")
        val filter = ServerTimeFilter(TestDateTimeUtil.fixed(now))
        val request = MockHttpServletRequest()
        val response = MockHttpServletResponse()
        val chain = mock<FilterChain>()

        filter.doFilter(request, response, chain)

        assertEquals(now.toInstant().toEpochMilli().toString(), response.getHeader(ServerTimeFilter.HEADER))
        verify(chain).doFilter(request, response)
    }
}

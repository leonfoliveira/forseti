package com.forsetijudge.core.config

import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import java.time.Clock

@Configuration
class ClockConfig {
    /**
     * The system clock in the default time zone, matching `OffsetDateTime.now()`.
     * Only [com.forsetijudge.core.util.DateTimeUtil] may depend on it.
     */
    @Bean
    fun clock(): Clock = Clock.systemDefaultZone()
}

package com.forsetijudge.core.api.http.middleware

import org.junit.jupiter.api.Test
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.orm.ObjectOptimisticLockingFailureException
import org.springframework.stereotype.Controller
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.ResponseBody

class GlobalExceptionHandlerConflictTest {
    // Not a @RestController, so the API contract test does not treat it as a production endpoint.
    @Controller
    @ResponseBody
    class ConflictingController {
        @GetMapping("/concurrent-update")
        fun concurrentUpdate(): String = throw ObjectOptimisticLockingFailureException("Contest", "id")

        @GetMapping("/duplicate")
        fun duplicate(): String = throw DataIntegrityViolationException("duplicate key value violates unique constraint")
    }

    private val mvc =
        MockMvcBuilders
            .standaloneSetup(ConflictingController())
            .setControllerAdvice(GlobalExceptionHandler())
            .build()

    @Test
    fun `answers a concurrent update with 409 instead of 500`() {
        mvc.get("/concurrent-update").andExpect {
            status { isConflict() }
            jsonPath("$.message") { value("The data was changed by someone else. Reload it and try again") }
        }
    }

    @Test
    fun `answers a constraint violation with 409 instead of 500`() {
        mvc.get("/duplicate").andExpect {
            status { isConflict() }
            jsonPath("$.message") { value("The data conflicts with existing data. Reload it and try again") }
        }
    }
}

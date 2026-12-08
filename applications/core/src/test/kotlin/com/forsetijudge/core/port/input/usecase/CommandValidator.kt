package com.forsetijudge.core.port.input.usecase

import jakarta.validation.Validation
import jakarta.validation.Validator
import org.junit.jupiter.api.Assertions.assertEquals

object CommandValidator {
    private val validator: Validator = Validation.buildDefaultValidatorFactory().validator

    fun messages(command: Any): Set<String> = validator.validate(command).map { it.message }.toSet()

    fun assertValid(command: Any) {
        assertEquals(emptySet<String>(), messages(command))
    }

    fun assertViolations(
        command: Any,
        vararg expected: String,
    ) {
        assertEquals(expected.toSet(), messages(command))
    }
}

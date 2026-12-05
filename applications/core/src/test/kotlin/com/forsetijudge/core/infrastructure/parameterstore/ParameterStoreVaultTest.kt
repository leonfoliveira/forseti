package com.forsetijudge.core.infrastructure.parameterstore

import com.forsetijudge.core.testcontainer.TestContainerFloci
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.SpringBootTest
import org.testcontainers.junit.jupiter.Testcontainers
import software.amazon.awssdk.services.ssm.model.ParameterType

@Testcontainers
@SpringBootTest
class ParameterStoreVaultTest : TestContainerFloci() {
    private val vault = ParameterStoreVault(ssmClient)

    @Test
    fun `reads a secure string stored in parameter store`() {
        ssmClient.putParameter { it.name("test-secret").value("s3cr3t").type(ParameterType.SECURE_STRING) }

        assertEquals("s3cr3t", vault.getSecret("test-secret"))
    }
}

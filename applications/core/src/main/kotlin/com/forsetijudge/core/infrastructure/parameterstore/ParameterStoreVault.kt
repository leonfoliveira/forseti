package com.forsetijudge.core.infrastructure.parameterstore

import com.forsetijudge.core.domain.exception.InternalServerException
import com.forsetijudge.core.infrastructure.parameterstore.adapter.ParameterStore
import com.forsetijudge.core.port.output.vault.Vault
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import software.amazon.awssdk.services.ssm.SsmClient

@Component
class ParameterStoreVault(
    ssmClient: SsmClient,
) : Vault {
    private val logger = SafeLogger(this::class)

    private val parameterStore = ParameterStore(ssmClient)

    override fun getSecret(key: String): String {
        logger.info("Retrieving secret for key: $key")
        val value =
            parameterStore.getParameterValue(key) ?: throw InternalServerException("Secret not found for key: $key")
        return value
    }
}

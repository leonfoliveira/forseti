package com.forsetijudge.core.infrastructure.parameterstore.adapter

import com.forsetijudge.core.util.SafeLogger
import software.amazon.awssdk.services.ssm.SsmClient
import software.amazon.awssdk.services.ssm.model.GetParameterRequest

class ParameterStore(
    private val ssmClient: SsmClient,
) {
    private val logger = SafeLogger(this::class)

    fun getParameterValue(name: String): String? {
        logger.info("Getting parameter value from name $name")

        val request =
            GetParameterRequest
                .builder()
                .name(name)
                .withDecryption(true)
                .build()

        return ssmClient.getParameter(request).parameter()?.value()
    }
}

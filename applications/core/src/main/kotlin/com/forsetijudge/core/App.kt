package com.forsetijudge.core

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.persistence.autoconfigure.EntityScan
import org.springframework.boot.runApplication
import org.springframework.data.jpa.repository.config.EnableJpaRepositories
import org.springframework.scheduling.annotation.EnableScheduling

@SpringBootApplication(
    scanBasePackages = [
        "com.forsetijudge.core",
    ],
)
@EntityScan(
    basePackages = [
        "com.forsetijudge.core.domain.entity",
        "com.forsetijudge.core.adapter.jpa.aud",
    ],
)
@EnableJpaRepositories(
    basePackages = [
        "com.forsetijudge.core.adapter.jpa",
    ],
)
@EnableScheduling
class App

fun main(args: Array<String>) {
    runApplication<App>(*args)
}

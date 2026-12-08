import org.yaml.snakeyaml.Yaml

group = "com.forsetijudge"
version = "1.0-SNAPSHOT"

repositories {
    maven("https://maven-central.storage-download.googleapis.com/maven2/")
    mavenCentral()
}

plugins {
    alias(libs.plugins.flyway)
    alias(libs.plugins.kotlinJpa)
    alias(libs.plugins.kotlinJvm)
    alias(libs.plugins.kotlinSerialization)
    alias(libs.plugins.kotlinSpring)
    alias(libs.plugins.ktlint)
    alias(libs.plugins.kover)
    alias(libs.plugins.pitest)
    alias(libs.plugins.spring)
    `java-test-fixtures`
}

dependencies {
    implementation(libs.awsSdkS3)
    implementation(libs.awsSdkScheduler)
    implementation(libs.awsSdkSqs)
    implementation(libs.awsSdkSsm)
    implementation(libs.bcrypt)
    implementation(libs.commonsNet)
    implementation(libs.hibernateEnvers)
    implementation(libs.hypersistenceUtilsHibernate70)
    implementation(libs.jacksonModuleKotlin)
    implementation(libs.kotlinReflect)
    implementation(libs.kotlinxDatetime)
    implementation(libs.kotlinxSerializationJson)
    implementation(libs.kotlinxCoroutines)
    implementation(libs.opencsv)
    implementation(libs.opentelemetryApi)
    implementation(libs.opentelemetryInstrumentationLogbackMdc)
    implementation(libs.postgresql)
    implementation(libs.springBootStarter)
    implementation(libs.springBootStarterActuator)
    implementation(libs.springBootStarterDataJpa)
    implementation(libs.springBootStarterDataRedis)
    implementation(libs.springBootStarterSecurity)
    implementation(libs.springBootStarterValidation)
    implementation(libs.springBootStarterWeb)

    testFixturesImplementation(libs.awsSdkCloudformation)
    testFixturesImplementation(libs.awsSdkElasticache)
    testFixturesImplementation(libs.awsSdkRds)
    testFixturesImplementation(libs.awsSdkS3)
    testFixturesImplementation(libs.awsSdkScheduler)
    testFixturesImplementation(libs.awsSdkSqs)
    testFixturesImplementation(libs.awsSdkSsm)
    testFixturesImplementation(libs.flyway)
    testFixturesImplementation(libs.jacksonModuleKotlin)
    testFixturesImplementation(libs.springBootStarterDataRedis)
    testFixturesImplementation(libs.springBootStarterTest)
    testFixturesImplementation(libs.springBootTestcontainersFloci)
    testFixturesImplementation(libs.testcontainersJunitJupiter)
    testFixturesImplementation(libs.testcontainersFlociAWS)

    testFixturesRuntimeOnly(libs.flywayDatabasePostgresql)

    testImplementation(libs.jacksonModuleKotlin)
    testImplementation(libs.jsonSchemaValidator)
    testImplementation(libs.junitJupiterApi)
    testImplementation(libs.mockitoKotlin)
    testImplementation(libs.opentelemetrySdkTesting)
    testImplementation(libs.springBootStarterTest)
    testImplementation(libs.springBootTestcontainers)
    testImplementation(libs.springBootTestcontainersFloci)
    testImplementation(libs.testcontainersJunitJupiter)
    testImplementation(libs.testcontainersFlociAWS)

    developmentOnly(libs.springBootDevTools)
}

buildscript {
    dependencies {
        classpath(libs.snakeyaml)
        classpath(libs.flywayDatabasePostgresql)
    }
}

val yaml = Yaml()
val activeProfile = System.getenv("SPRING_PROFILES_ACTIVE") ?: "development"
val configFile = File("$rootDir/src/main/resources/application-$activeProfile.yaml")
val config: Map<String, Any> = yaml.load(configFile.inputStream())

@Suppress("UNCHECKED_CAST")
fun resolve(key: String): String {
    val path = key.split(".")
    var value: Any = config
    path.forEach { value = (value as Map<String, Any>)[it]!! }
    val regex = "\\$\\{([^:}]+):([^}]+)}".toRegex()
    return regex.replace(value as String) { match ->
        val envVar = match.groupValues[1]
        val default = match.groupValues[2]
        System.getenv(envVar) ?: default
    }
}

flyway {
    url = resolve("spring.datasource.url")
    user = resolve("spring.datasource.username")
    password = resolve("spring.datasource.password")
    locations = arrayOf("filesystem:./src/main/resources/migration")
    baselineOnMigrate = true
    validateMigrationNaming = true
    cleanDisabled = false
}

kover {
    currentProject {
        sources {
            includedSourceSets.add("main")
        }
    }
    reports {
        filters {
            excludes {
                annotatedBy(
                    "org.springframework.context.annotation.Configuration",
                    "com.forsetijudge.core.util.SkipCoverage",
                )
                classes(
                    "com.forsetijudge.core.App",
                    "com.forsetijudge.core.AppKt",
                )
                packages(
                    "com.forsetijudge.core.port",
                )
            }
        }
        verify {
            rule("Minimum Line Coverage") {
                minBound(90)
            }
            // A ratchet just below the current branch coverage: raise it as coverage improves
            rule("Minimum Branch Coverage") {
                minBound(78, kotlinx.kover.gradle.plugin.dsl.CoverageUnit.BRANCH)
            }
        }
    }
}

// Mutation testing of the critical business rules, run on a schedule (see .github/workflows/mutation-test.yaml)
pitest {
    pitestVersion.set("1.30.2")
    junit5PluginVersion.set("1.2.3")
    targetClasses.set(
        listOf(
            "com.forsetijudge.core.application.helper.leaderboard.*",
            "com.forsetijudge.core.application.helper.ContestAuthorizer*",
            "com.forsetijudge.core.domain.entity.Contest",
            "com.forsetijudge.core.domain.model.*",
        ),
    )
    excludedClasses.set(listOf("com.forsetijudge.core.domain.model.dashboard.*"))
    targetTests.set(
        listOf(
            "com.forsetijudge.core.application.helper.leaderboard.*",
            "com.forsetijudge.core.application.helper.ContestAuthorizer*",
            "com.forsetijudge.core.domain.*",
        ),
    )
    // Kotlin null checks and logging are not business logic
    avoidCallsTo.set(setOf("kotlin.jvm.internal", "com.forsetijudge.core.util.SafeLogger"))
    threads.set(Runtime.getRuntime().availableProcessors())
    outputFormats.set(listOf("HTML", "XML"))
    timestampedReports.set(false)
    // Remaining survivors are equivalent mutants (Kotlin inline stdlib internals); fail on regressions
    mutationThreshold.set(85)
}

tasks.bootJar {
    archiveFileName.set("core.jar")
}

tasks.test {
    useJUnitPlatform()
    systemProperty("spring.profiles.active", "test")

    // Contract tests read the shared SQS message schemas
    val contractsDir = rootProject.layout.projectDirectory.dir("../../contracts")
    inputs.dir(contractsDir).withPropertyName("contracts")
    systemProperty("contracts.dir", contractsDir.asFile.absolutePath)
}

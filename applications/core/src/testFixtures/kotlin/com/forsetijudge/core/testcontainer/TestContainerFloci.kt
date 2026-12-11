package com.forsetijudge.core.testcontainer

import io.floci.testcontainers.FlociContainer
import org.flywaydb.core.Flyway
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import org.testcontainers.images.RemoteDockerImage
import org.testcontainers.utility.DockerImageName
import org.testcontainers.utility.MountableFile
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider
import software.amazon.awssdk.regions.Region
import software.amazon.awssdk.services.cloudformation.CloudFormationClient
import software.amazon.awssdk.services.elasticache.ElastiCacheClient
import software.amazon.awssdk.services.rds.RdsClient
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.S3Configuration
import software.amazon.awssdk.services.s3.presigner.S3Presigner
import software.amazon.awssdk.services.sqs.SqsAsyncClient
import software.amazon.awssdk.services.sqs.SqsClient
import software.amazon.awssdk.services.ssm.SsmClient
import java.net.URI

abstract class TestContainerFloci {
    companion object {
        private const val DB_PASSWORD = "forsetijudge"
        private const val MIGRATION_MAX_ATTEMPTS = 30
        private const val MIGRATION_RETRY_DELAY_MS = 1000L

        // Image Floci starts for the RDS instance; keep it in step with EngineVersion in floci/cloudformation/template.yaml
        private const val RDS_IMAGE = "postgres:16-alpine"

        // Singleton container shared by all test classes; started once below and cleaned up by Ryuk
        @JvmStatic
        val floci: FlociContainer =
            FlociContainer("floci/floci:2.4.0-compat")
                .withSsmConfig { it.enabled(true) }
                .withS3Config { it.enabled(true) }
                .withElastiCacheConfig { it.enabled(true) }
                .withRdsConfig { it.enabled(true) }
                .withSqsConfig { it.enabled(true) }
                .withEventBridgeConfig { it.enabled(true) }
                .withDockerSocket(true)
                .withCreateContainerCmdModifier { it.withUser("root") }
                .withCopyToContainer(
                    MountableFile.forClasspathResource("floci/"),
                    "/etc/floci",
                )

        val cloudFormationClient: CloudFormationClient
        val elastiCacheClient: ElastiCacheClient
        val rdsClient: RdsClient
        val s3Client: S3Client
        val s3Presigner: S3Presigner
        val sqsClient: SqsClient
        val sqsAsyncClient: SqsAsyncClient
        val ssmClient: SsmClient
        private val properties: Map<String, String>

        init {
            // Floci pulls this image inside its 30-second init hook, which a slow connection cannot finish
            RemoteDockerImage(DockerImageName.parse(RDS_IMAGE)).get()
            floci.start()

            val credentials: StaticCredentialsProvider =
                StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(
                        floci.accessKey,
                        floci.secretKey,
                    ),
                )

            cloudFormationClient =
                CloudFormationClient
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .credentialsProvider(credentials)
                    .region(Region.of(floci.region))
                    .build()

            elastiCacheClient =
                ElastiCacheClient
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .credentialsProvider(credentials)
                    .region(Region.of(floci.region))
                    .build()

            rdsClient =
                RdsClient
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .credentialsProvider(credentials)
                    .region(Region.of(floci.region))
                    .build()

            s3Client =
                S3Client
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .region(Region.of(floci.region))
                    .credentialsProvider(credentials)
                    .forcePathStyle(true)
                    .build()

            s3Presigner =
                S3Presigner
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .credentialsProvider(credentials)
                    .region(Region.of(floci.region))
                    .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build())
                    .build()

            sqsClient =
                SqsClient
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .credentialsProvider(credentials)
                    .region(Region.of(floci.region))
                    .build()

            sqsAsyncClient =
                SqsAsyncClient
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .credentialsProvider(credentials)
                    .region(Region.of(floci.region))
                    .build()

            ssmClient =
                SsmClient
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .credentialsProvider(credentials)
                    .region(Region.of(floci.region))
                    .build()

            val cacheEndpoint =
                elastiCacheClient
                    .describeCacheClusters {
                        it.cacheClusterId("test-core-cache").showCacheNodeInfo(true)
                    }.cacheClusters()
                    .first()
                    .cacheNodes()
                    .first()
                    .endpoint()

            val elastiCacheHost = floci.host
            val elastiCachePort = floci.getMappedPort(cacheEndpoint.port())

            val dbInstance =
                rdsClient
                    .describeDBInstances {
                        it.dbInstanceIdentifier("test-core-db")
                    }.dbInstances()
                    .first()

            // FlociContainer publishes the RDS endpoint with the host-mapped port, but the address is container-internal
            val rdsHost = floci.host
            val rdsPort = dbInstance.endpoint().port()

            val jdbcUrl = "jdbc:postgresql://$rdsHost:$rdsPort/${dbInstance.dbName()}"
            migrateDatabase(jdbcUrl, dbInstance.masterUsername(), DB_PASSWORD)

            val awsQueueUrl = "${floci.endpoint}/queue/${floci.region}/000000000000"
            properties =
                mapOf(
                    "spring.datasource.url" to jdbcUrl,
                    "spring.data.redis.host" to elastiCacheHost,
                    "spring.data.redis.port" to elastiCachePort.toString(),
                    "aws.endpoint" to floci.endpoint,
                    "aws.access-key-id" to floci.accessKey,
                    "aws.secret-access-key" to floci.secretKey,
                    "aws.sqs.submission-queue-url" to "$awsQueueUrl/test-submission-queue",
                    "aws.sqs.submission-failed-queue-url" to "$awsQueueUrl/test-submission-failed-queue",
                    "aws.sqs.submission-judged-queue-url" to "$awsQueueUrl/test-submission-judged-queue",
                    "aws.sqs.auto-freeze-queue-url" to "$awsQueueUrl/test-auto-freeze-queue",
                )
        }

        /**
         * Applies the application migrations to the RDS instance. The database may still be booting when the
         * instance is described, so the migration is retried until the connection is accepted.
         */
        private fun migrateDatabase(
            url: String,
            user: String,
            password: String,
        ) {
            val flyway =
                Flyway
                    .configure()
                    .dataSource(url, user, password)
                    .locations("classpath:migration")
                    .load()

            var attempt = 1
            while (true) {
                try {
                    flyway.migrate()
                    return
                } catch (e: Exception) {
                    if (attempt >= MIGRATION_MAX_ATTEMPTS) throw e
                    attempt++
                    Thread.sleep(MIGRATION_RETRY_DELAY_MS)
                }
            }
        }

        /**
         * Registers the container connection properties before the Spring context is created.
         * Accessing the companion object here also guarantees the container is started first.
         */
        @JvmStatic
        @DynamicPropertySource
        fun registerProperties(registry: DynamicPropertyRegistry) {
            properties.forEach { (key, value) -> registry.add(key) { value } }
        }
    }
}

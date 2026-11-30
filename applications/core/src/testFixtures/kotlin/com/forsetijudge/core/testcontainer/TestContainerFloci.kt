package com.forsetijudge.core.testcontainer

import io.floci.testcontainers.FlociContainer
import java.net.URI
import org.testcontainers.junit.jupiter.Container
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
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient
import software.amazon.awssdk.services.sqs.SqsAsyncClient
import software.amazon.awssdk.services.sqs.SqsClient

abstract class TestContainerFloci {
    companion object {
        @JvmStatic
        @Container
        val floci: FlociContainer =
            FlociContainer("floci/floci:2.4.0-compat")
                .withSecretsManagerConfig { it.enabled(true) }
                .withS3Config { it.enabled(true) }
                .withElastiCacheConfig { it.enabled(true) }
                .withRdsConfig { it.enabled(true) }
                .withSqsConfig { it.enabled(true) }
                .withEventBridgeConfig { it.enabled(true) }
                .withDockerSocket(true)
                .withCreateContainerCmdModifier { it.withUser("root") }
                .withExposedPorts(4566, *(6379..6399).toList().toTypedArray(), *(7001..7099).toList().toTypedArray())
                .withCopyToContainer(
                    MountableFile.forClasspathResource("floci/"),
                    "/etc/floci",
                )

        val cloudFormationClient: CloudFormationClient
        val elastiCacheClient: ElastiCacheClient
        val rdsClient: RdsClient
        val s3Client: S3Client
        val s3Presigner: S3Presigner
        val secretsManagerClient: SecretsManagerClient
        val sqsClient: SqsClient
        val sqsAsyncClient: SqsAsyncClient

        init {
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

            secretsManagerClient =
                SecretsManagerClient
                    .builder()
                    .endpointOverride(URI.create(floci.endpoint))
                    .credentialsProvider(credentials)
                    .region(Region.of(floci.region))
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

            val rdsHost = dbInstance.endpoint().address()
            val rdsPort = floci.getMappedPort(dbInstance.endpoint().port())

            System.setProperty("spring.datasource.url", "jdbc:postgresql://$rdsHost:$rdsPort/test-core-db")
            System.setProperty("spring.data.redis.host", elastiCacheHost)
            System.setProperty("spring.data.redis.port", elastiCachePort.toString())
            System.setProperty("aws.endpoint", floci.endpoint)
            System.setProperty("aws.access-key-id", floci.accessKey)
            System.setProperty("aws.secret-access-key", floci.secretKey)

            val awsUrl = "http://${floci.host}:${floci.getMappedPort(4566)}"
            System.setProperty(
                "aws.sqs.submission-queue-url",
                "$awsUrl/queue/us-east-1/000000000000/test-submission-queue",
            )
            System.setProperty(
                "aws.sqs.submission-failed-queue-url",
                "$awsUrl/queue/us-east-1/000000000000/test-submission-failed-queue",
            )
            System.setProperty(
                "aws.sqs.submission-judged-queue-url",
                "$awsUrl/queue/us-east-1/000000000000/test-submission-judged-queue",
            )
            System.setProperty(
                "aws.sqs.auto-freeze-queue-url",
                "$awsUrl/queue/us-east-1/000000000000/test-auto-freeze-queue",
            )
        }
    }
}

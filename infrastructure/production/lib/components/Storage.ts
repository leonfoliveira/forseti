import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as elasticache from "aws-cdk-lib/aws-elasticache";
import * as rds from "aws-cdk-lib/aws-rds";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as s3 from "aws-cdk-lib/aws-s3";
import type * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";
import { Component } from "../shared/base";
import type { Config } from "../shared/config";

export interface StorageProps {
  readonly vpc: ec2.IVpc;
  readonly coreDbSecurityGroup: ec2.ISecurityGroup;
  readonly coreCacheSecurityGroup: ec2.ISecurityGroup;
  readonly coreDbPassword: secretsmanager.ISecret;
  readonly coreCacheAuthToken: secretsmanager.ISecret;
}

/**
 * The storage: the S3 buckets, the core PostgreSQL database and the core Redis
 * cache in the private subnets, all encrypted at rest. Buckets only accept
 * HTTPS and the cache requires TLS and an AUTH token. Buckets are not
 * force-deleted: empty them before deleting the stack, and turn off the
 * database deletion protection first.
 */
export class Storage extends Component {
  public static readonly CORE_DB_NAME = "forseti";
  public static readonly CORE_DB_USERNAME = "forseti";

  public readonly coreBucket: s3.Bucket;
  public readonly webappBucket: s3.Bucket;
  public readonly coreDb: rds.DatabaseInstance;
  public readonly coreDbRecord: route53.CnameRecord;
  public readonly coreCache: elasticache.CfnReplicationGroup;
  public readonly coreCacheRecord: route53.CnameRecord;

  constructor(scope: Construct, config: Config, props: StorageProps) {
    super(scope, "Storage", config);

    const hostedZone = this.hostedZone();
    const privateSubnets: ec2.SubnetSelection = { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS };

    // -----------
    // core-bucket
    // -----------
    const coreBucketName = this.resourceName("core-bucket");
    this.coreBucket = new s3.Bucket(this, "CoreBucket", {
      bucketName: coreBucketName,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      cors: [
        {
          allowedHeaders: ["*"],
          allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT],
          allowedOrigins: [`https://${config.domainName}`, `https://*.${config.domainName}`],
          exposedHeaders: ["ETag"],
          maxAge: 3000,
        },
      ],
      // Contest exports (applications/functions exportContest) are downloaded
      // by hand and kept a week; an export that failed mid-upload leaves parts,
      // removed after a day.
      lifecycleRules: [
        {
          id: "expire-exports",
          prefix: "exports/",
          expiration: cdk.Duration.days(7),
          abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
        },
      ],
    });
    this.nameTag(this.coreBucket, coreBucketName);

    // -------------
    // webapp-bucket
    // -------------
    // Its policy, which also denies requests without TLS, is in Webapp: it
    // names the CloudFront distribution, and a bucket has only one policy.
    const webappBucketName = this.resourceName("webapp-bucket");
    this.webappBucket = new s3.Bucket(this, "WebappBucket", {
      bucketName: webappBucketName,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.nameTag(this.webappBucket, webappBucketName);

    // --------
    // Database
    // --------
    const coreDbSubnetGroupName = this.resourceName("core-db-private-subnet-group");
    const coreDbSubnetGroup = new rds.SubnetGroup(this, "CoreDBSubnetGroup", {
      vpc: props.vpc,
      vpcSubnets: privateSubnets,
      subnetGroupName: coreDbSubnetGroupName,
      description: "Private subnets of the core database",
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.nameTag(coreDbSubnetGroup, coreDbSubnetGroupName);

    const coreDbName = this.resourceName("core-database");
    this.coreDb = new rds.DatabaseInstance(this, "CoreDB", {
      instanceIdentifier: coreDbName,
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.of("18.6", "18") }),
      instanceType: new ec2.InstanceType(config.coreDbInstanceClass.replace(/^db\./, "")),
      allocatedStorage: 20,
      storageType: rds.StorageType.GP3,
      port: 5432,
      databaseName: Storage.CORE_DB_NAME,
      credentials: rds.Credentials.fromPassword(Storage.CORE_DB_USERNAME, props.coreDbPassword.secretValue),
      storageEncrypted: true,
      deletionProtection: true,
      backupRetention: cdk.Duration.days(config.coreDbBackupRetentionDays),
      copyTagsToSnapshot: true,
      multiAz: false,
      publiclyAccessible: false,
      vpc: props.vpc,
      subnetGroup: coreDbSubnetGroup,
      securityGroups: [this.importSecurityGroup("CoreDBSecurityGroup", props.coreDbSecurityGroup)],
      // Deleting or replacing the instance takes a final snapshot.
      removalPolicy: cdk.RemovalPolicy.SNAPSHOT,
    });
    this.nameTag(this.coreDb, coreDbName);

    this.coreDbRecord = new route53.CnameRecord(this, "CoreDBRecord", {
      zone: hostedZone,
      recordName: `db.${config.domainName}`,
      domainName: this.coreDb.dbInstanceEndpointAddress,
      ttl: cdk.Duration.minutes(5),
    });

    // -----
    // Cache
    // -----
    const coreCacheSubnetGroupName = this.resourceName("core-cache-private-subnet-group");
    const coreCacheSubnetGroup = new elasticache.CfnSubnetGroup(this, "CoreCacheSubnetGroup", {
      cacheSubnetGroupName: coreCacheSubnetGroupName,
      description: "Private subnets of the core cache",
      subnetIds: props.vpc.selectSubnets(privateSubnets).subnetIds,
    });
    this.nameTag(coreCacheSubnetGroup, coreCacheSubnetGroupName);

    const coreCacheName = this.resourceName("core-cache");
    this.coreCache = new elasticache.CfnReplicationGroup(this, "CoreCache", {
      replicationGroupId: coreCacheName,
      replicationGroupDescription: "Core Redis cache, a single node",
      engine: "redis",
      engineVersion: "7.1",
      cacheNodeType: config.coreCacheNodeType,
      numCacheClusters: 1,
      automaticFailoverEnabled: false,
      multiAzEnabled: false,
      cacheParameterGroupName: "default.redis7",
      port: 6379,
      cacheSubnetGroupName: coreCacheSubnetGroup.ref,
      securityGroupIds: [props.coreCacheSecurityGroup.securityGroupId],
      atRestEncryptionEnabled: true,
      transitEncryptionEnabled: true,
      authToken: props.coreCacheAuthToken.secretValue.unsafeUnwrap(),
    });
    this.nameTag(this.coreCache, coreCacheName);

    this.coreCacheRecord = new route53.CnameRecord(this, "CoreCacheRecord", {
      zone: hostedZone,
      recordName: `cache.${config.domainName}`,
      domainName: this.coreCache.attrPrimaryEndPointAddress,
      ttl: cdk.Duration.minutes(5),
    });

    // Read by the deploy workflow and the scripts.
    this.output("CoreBucketName", this.coreBucket.bucketName, "Name of the core bucket");
    this.output("WebappBucketName", this.webappBucket.bucketName, "Name of the webapp bucket");
    this.output(
      "CoreDBInstanceIdentifier",
      this.coreDb.instanceIdentifier,
      "The identifier of the database instance",
    );
    this.output("CoreDBDomain", this.coreDbRecord.domainName, "The custom DNS name of the database instance");
    this.output("CoreCacheDomain", this.coreCacheRecord.domainName, "The custom DNS name of the cache");
  }

  /** The replication group ID of the core cache, a plain name. */
  public get coreCacheReplicationGroupId(): string {
    return this.resourceName("core-cache");
  }

  /** The hostname of the core cache's primary endpoint. */
  public get coreCacheEndpoint(): string {
    return this.coreCache.attrPrimaryEndPointAddress;
  }

  /** The port of the core cache's primary endpoint. */
  public get coreCachePort(): string {
    return this.coreCache.attrPrimaryEndPointPort;
  }
}

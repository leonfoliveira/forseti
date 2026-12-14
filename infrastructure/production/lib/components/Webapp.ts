import * as cdk from "aws-cdk-lib";
import type * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as iam from "aws-cdk-lib/aws-iam";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as targets from "aws-cdk-lib/aws-route53-targets";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";

export interface WebappProps {
  readonly webappBucket: s3.IBucket;
  readonly certificate: acm.ICertificate;
}

/**
 * The webapp: the CloudFront distribution of the webapp bucket on *.<domain>.
 * Paths without a file extension serve index.html, for client-side routes.
 */
export class Webapp extends Component {
  public readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, config: Config, props: WebappProps) {
    super(scope, "Webapp", config);

    // Imported, so the origin does not add a second policy to the bucket of
    // Storage: the policy below names the distribution.
    const bucket = s3.Bucket.fromBucketAttributes(this, "WebappBucket", {
      bucketName: props.webappBucket.bucketName,
      bucketArn: props.webappBucket.bucketArn,
      bucketRegionalDomainName: props.webappBucket.bucketRegionalDomainName,
    });

    const originAccessControl = new cloudfront.S3OriginAccessControl(this, "WebappOriginAccessControl", {
      originAccessControlName: this.resourceName("webapp-oac"),
      description: "Origin Access Control for webapp",
      signing: cloudfront.Signing.SIGV4_ALWAYS,
    });

    const spaFallback = new cloudfront.Function(this, "WebappSpaFallbackFunction", {
      functionName: this.resourceName("webapp-spa-fallback"),
      comment: "Serves index.html for paths without a file extension",
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      autoPublish: true,
      code: cloudfront.FunctionCode.fromInline(`function handler(event) {
  var request = event.request;
  if (request.uri.indexOf(".") === -1) {
    request.uri = "/index.html";
  }
  return request;
}`),
    });

    const wildcardDomain = `*.${config.domainName}`;
    this.distribution = new cloudfront.Distribution(this, "WebappDistribution", {
      domainNames: [wildcardDomain],
      certificate: props.certificate,
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
      sslSupportMethod: cloudfront.SSLMethod.SNI,
      priceClass: config.webappCloudFrontPriceClass as cloudfront.PriceClass,
      enableIpv6: true,
      httpVersion: cloudfront.HttpVersion.HTTP1_1,
      defaultRootObject: "index.html",
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket, {
          originAccessControl,
          originAccessLevels: [cloudfront.AccessLevel.READ],
        }),
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        compress: true,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
        functionAssociations: [{ eventType: cloudfront.FunctionEventType.VIEWER_REQUEST, function: spaFallback }],
      },
    });
    this.nameTag(this.distribution, this.resourceName("webapp-cdn"));
    cdk.Annotations.of(this.distribution).acknowledgeWarning(
      "@aws-cdk/aws-cloudfront-origins:updateImportedBucketPolicyOac",
      "The bucket policy is defined below",
    );

    const policy = new s3.BucketPolicy(this, "WebappBucketPolicy", { bucket });
    policy.document.addStatements(
      new iam.PolicyStatement({
        principals: [new iam.ServicePrincipal("cloudfront.amazonaws.com")],
        actions: ["s3:GetObject"],
        resources: [bucket.arnForObjects("*")],
        conditions: { StringEquals: { "AWS:SourceArn": this.distribution.distributionArn } },
      }),
      new iam.PolicyStatement({
        sid: "DenyInsecureTransport",
        effect: iam.Effect.DENY,
        principals: [new iam.AnyPrincipal()],
        actions: ["s3:*"],
        resources: [bucket.bucketArn, bucket.arnForObjects("*")],
        conditions: { Bool: { "aws:SecureTransport": "false" } },
      }),
    );

    const hostedZone = this.hostedZone();
    const target = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(this.distribution));
    new route53.ARecord(this, "WebappARecord", { zone: hostedZone, recordName: wildcardDomain, target });
    new route53.AaaaRecord(this, "WebappAaaaRecord", { zone: hostedZone, recordName: wildcardDomain, target });

    // Read by the deploy workflow, which uploads the webapp.
    this.output(
      "WebappEndpoint",
      `https://www.${config.domainName}`,
      "The endpoint of the webapp (any subdomain without its own record serves it)",
    );
    this.output(
      "WebappCloudfrontDistributionId",
      this.distribution.distributionId,
      "The ID of the webapp CloudFront distribution",
    );
  }
}

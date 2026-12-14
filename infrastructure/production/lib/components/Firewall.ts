import * as wafv2 from "aws-cdk-lib/aws-wafv2";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";

const visibility = (metricName: string): wafv2.CfnWebACL.VisibilityConfigProperty => ({
  sampledRequestsEnabled: true,
  cloudWatchMetricsEnabled: true,
  metricName,
});

const tooManyRequests: wafv2.CfnWebACL.RuleActionProperty = {
  block: { customResponse: { responseCode: 429 } },
};

/**
 * The web application firewall of the core CloudFront distribution: per-IP
 * rate limits on sign-in and on the whole API, plus the free AWS managed IP
 * reputation and known bad inputs rule groups. In us-east-1: CloudFront only
 * accepts web ACLs from that region.
 *
 * Contest venues put every contestant behind one IP, and they all sign in at
 * the start: keep the limits above the contestants of the largest venue (a
 * contest has up to 500 members) or allow the venue in coreAllowedIpCidrs.
 */
export class Firewall extends Component {
  public readonly coreWebAcl: wafv2.CfnWebACL;

  constructor(scope: Construct, config: Config) {
    super(scope, "Firewall", config);

    const rules: wafv2.CfnWebACL.RuleProperty[] = [];

    if (config.coreAllowedIpCidrs.length > 0) {
      const allowedIpsName = this.resourceName("core-allowed-ips");
      const allowedIps = new wafv2.CfnIPSet(this, "CoreAllowedIpSet", {
        name: allowedIpsName,
        description: "IP addresses that skip the core web ACL rules",
        scope: "CLOUDFRONT",
        ipAddressVersion: "IPV4",
        addresses: config.coreAllowedIpCidrs,
      });
      this.nameTag(allowedIps, allowedIpsName);

      rules.push({
        name: "allowed-ips",
        priority: 0,
        action: { allow: {} },
        statement: { ipSetReferenceStatement: { arn: allowedIps.attrArn } },
        visibilityConfig: visibility("allowed-ips"),
      });
    }

    rules.push(
      {
        name: "ip-reputation",
        priority: 1,
        overrideAction: { none: {} },
        statement: {
          managedRuleGroupStatement: { vendorName: "AWS", name: "AWSManagedRulesAmazonIpReputationList" },
        },
        visibilityConfig: visibility("ip-reputation"),
      },
      {
        name: "known-bad-inputs",
        priority: 2,
        overrideAction: { none: {} },
        statement: {
          managedRuleGroupStatement: { vendorName: "AWS", name: "AWSManagedRulesKnownBadInputsRuleSet" },
        },
        visibilityConfig: visibility("known-bad-inputs"),
      },
      {
        name: "sign-in-rate-limit",
        priority: 3,
        action: tooManyRequests,
        statement: {
          rateBasedStatement: {
            limit: config.coreSignInRateLimit,
            evaluationWindowSec: 300,
            aggregateKeyType: "IP",
            scopeDownStatement: {
              andStatement: {
                statements: [
                  {
                    byteMatchStatement: {
                      fieldToMatch: { method: {} },
                      positionalConstraint: "EXACTLY",
                      searchString: "POST",
                      textTransformations: [{ priority: 0, type: "NONE" }],
                    },
                  },
                  {
                    byteMatchStatement: {
                      fieldToMatch: { uriPath: {} },
                      positionalConstraint: "ENDS_WITH",
                      searchString: ":sign-in",
                      textTransformations: [{ priority: 0, type: "URL_DECODE" }],
                    },
                  },
                ],
              },
            },
          },
        },
        visibilityConfig: visibility("sign-in-rate-limit"),
      },
      {
        name: "rate-limit",
        priority: 4,
        action: tooManyRequests,
        statement: {
          rateBasedStatement: { limit: config.coreRateLimit, evaluationWindowSec: 300, aggregateKeyType: "IP" },
        },
        visibilityConfig: visibility("rate-limit"),
      },
    );

    const webAclName = this.resourceName("core-web-acl");
    this.coreWebAcl = new wafv2.CfnWebACL(this, "CoreWebAcl", {
      name: webAclName,
      description: "Rate limits and managed rules of the core API",
      scope: "CLOUDFRONT",
      defaultAction: { allow: {} },
      visibilityConfig: visibility(webAclName),
      rules,
    });
    this.nameTag(this.coreWebAcl, webAclName);
  }
}

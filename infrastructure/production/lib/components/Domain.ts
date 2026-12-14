import * as acm from "aws-cdk-lib/aws-certificatemanager";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";

/**
 * The wildcard certificate of the domain, in us-east-1: CloudFront only accepts
 * ACM certificates from that region. The hosted zone is created once by hand
 * (see infrastructure/README.md) and is not managed here.
 */
export class Domain extends Component {
  public readonly certificate: acm.Certificate;

  constructor(scope: Construct, config: Config) {
    super(scope, "Domain", config);

    this.certificate = new acm.Certificate(this, "Certificate", {
      domainName: `*.${config.domainName}`,
      validation: acm.CertificateValidation.fromDns(this.hostedZone()),
    });
    this.nameTag(this.certificate, this.resourceName("certificate"));
  }
}

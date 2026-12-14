import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";

interface NatInstanceProviderProps {
  readonly name: string;
  readonly securityGroupName: string;
  readonly instanceType: string;
  readonly machineImage: ec2.IMachineImage;
}

/**
 * One NAT instance in the first public subnet, routing the outbound traffic of
 * every private subnet. CDK's own NAT instance provider cannot require IMDSv2
 * or encrypt the root volume. The instance applies security updates daily with
 * dnf-automatic.
 */
class NatInstanceProvider extends ec2.NatProvider {
  public instance?: ec2.CfnInstance;
  private readonly gateways: ec2.GatewayConfig[] = [];

  constructor(
    private readonly component: Component,
    private readonly props: NatInstanceProviderProps,
  ) {
    super();
  }

  public get configuredGateways(): ec2.GatewayConfig[] {
    return this.gateways;
  }

  public configureNat(options: ec2.ConfigureNatOptions): void {
    const { vpc } = options;
    const subnet = options.natSubnets[0];

    const securityGroup = new ec2.CfnSecurityGroup(this.component, "NatSecurityGroup", {
      groupName: this.props.securityGroupName,
      groupDescription: "Security group for the NAT instance",
      vpcId: vpc.vpcId,
      securityGroupIngress: [{ ipProtocol: "-1", cidrIp: vpc.vpcCidrBlock, description: "Traffic from the VPC" }],
      securityGroupEgress: [{ ipProtocol: "-1", cidrIp: "0.0.0.0/0" }],
    });
    this.component.nameTag(securityGroup, this.props.securityGroupName);

    const userData = [
      "#!/bin/bash",
      "set -euo pipefail",
      "echo latest > /etc/dnf/vars/releasever",
      "dnf install -y iptables-services dnf-automatic",
      "sed -i -e 's/^upgrade_type *=.*/upgrade_type = security/' \\",
      "  -e 's/^apply_updates *=.*/apply_updates = yes/' /etc/dnf/automatic.conf",
      "systemctl enable --now dnf-automatic.timer",
      "echo 'net.ipv4.ip_forward = 1' > /etc/sysctl.d/90-nat.conf",
      "sysctl -p /etc/sysctl.d/90-nat.conf",
      `interface="$(ip -o -4 route show to default | awk '{print $5}' | head -n1)"`,
      `iptables -t nat -A POSTROUTING -o "$interface" -s ${vpc.vpcCidrBlock} -j MASQUERADE`,
      "iptables -F FORWARD",
      "iptables-save > /etc/sysconfig/iptables",
      "systemctl enable --now iptables",
      "",
    ].join("\n");

    this.instance = new ec2.CfnInstance(this.component, "NatInstance", {
      imageId: this.props.machineImage.getImage(this.component).imageId,
      instanceType: this.props.instanceType,
      subnetId: subnet.subnetId,
      securityGroupIds: [securityGroup.attrGroupId],
      sourceDestCheck: false,
      metadataOptions: { httpTokens: "required", httpPutResponseHopLimit: 1 },
      blockDeviceMappings: [
        { deviceName: "/dev/xvda", ebs: { encrypted: true, volumeType: "gp3", deleteOnTermination: true } },
      ],
      userData: cdk.Fn.base64(userData),
    });
    // The instance installs packages at boot, through the internet gateway.
    this.instance.node.addDependency(subnet.internetConnectivityEstablished);
    this.component.nameTag(this.instance, this.props.name);

    this.gateways.push({ az: subnet.availabilityZone, gatewayId: this.instance.ref });
    for (const privateSubnet of options.privateSubnets) {
      this.configureSubnet(privateSubnet);
    }
  }

  public configureSubnet(subnet: ec2.PrivateSubnet): void {
    subnet.addRoute("DefaultRoute", {
      routerType: ec2.RouterType.INSTANCE,
      routerId: this.instance!.ref,
      enablesInternetConnectivity: true,
    });
  }
}

/**
 * The network: a VPC with two public and two private subnets, an internet
 * gateway, a NAT instance in a public subnet for the private subnets' outbound
 * traffic, and an S3 gateway endpoint.
 */
export class Network extends Component {
  public readonly vpc: ec2.Vpc;
  public readonly natInstance: ec2.CfnInstance;

  constructor(scope: Construct, config: Config) {
    super(scope, "Network", config);

    const natProvider = new NatInstanceProvider(this, {
      name: this.resourceName("nat-instance"),
      securityGroupName: this.resourceName("nat-sg"),
      instanceType: config.natInstanceType,
      // Resolved at deploy time from the public SSM parameter of the latest AMI.
      machineImage: ec2.MachineImage.fromSsmParameter(
        "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64",
      ),
    });

    this.vpc = new ec2.Vpc(this, "Vpc", {
      ipAddresses: ec2.IpAddresses.cidr("10.0.0.0/16"),
      maxAzs: 2,
      enableDnsSupport: true,
      enableDnsHostnames: true,
      natGatewayProvider: natProvider,
      natGateways: 1,
      subnetConfiguration: [
        { name: "public", subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24, mapPublicIpOnLaunch: true },
        { name: "private", subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 24 },
      ],
      // The restriction runs in a Lambda-backed custom resource whose role the
      // permissions boundary does not allow to change security groups.
      restrictDefaultSecurityGroup: false,
      gatewayEndpoints: {
        S3: {
          service: ec2.GatewayVpcEndpointAwsService.S3,
          subnets: [{ subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }],
        },
      },
    });
    this.natInstance = natProvider.instance!;

    this.nameTag(this.vpc.node.defaultChild!, this.resourceName("vpc"));
    this.nameTag(this.vpc.node.findChild("IGW"), this.resourceName("igw"));
    for (const [kind, subnets] of [
      ["public", this.vpc.publicSubnets],
      ["private", this.vpc.privateSubnets],
    ] as const) {
      for (const subnet of subnets) {
        cdk.Tags.of(subnet).add("Name", this.resourceName(`${kind}-subnet`), { priority: 300 });
        cdk.Tags.of(subnet.node.findChild("RouteTable")).add("Name", this.resourceName(`${kind}-rt`), {
          priority: 400,
        });
      }
    }

    this.output("NatInstanceId", this.natInstance.ref, "The ID of the NAT instance");
  }
}

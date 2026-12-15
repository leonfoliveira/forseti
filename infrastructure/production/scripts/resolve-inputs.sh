#!/usr/bin/env bash
#
# Looks up the values the infrastructure stacks need that no stack outputs, and
# exports them for the following GitHub Actions steps:
#
# - CFN_HostedZoneId: the Route 53 public hosted zone of CFN_DomainName, created
#   by hand (see infrastructure/README.md).
# - CFN_CloudFrontPrefixListId: the CloudFront origin-facing managed prefix list.
#
# Usage: resolve-inputs.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

domain="${CFN_DomainName:?CFN_DomainName must be set}"

zone_id="$(aws route53 list-hosted-zones-by-name --dns-name "$domain" \
  --query "HostedZones[?Name=='${domain}.' && !Config.PrivateZone].Id | [0]" \
  --output text)"
if [ -z "$zone_id" ] || [ "$zone_id" = None ]; then
  echo "::error::No public hosted zone found for $domain" >&2
  exit 1
fi

prefix_list_id="$(aws ec2 describe-managed-prefix-lists \
  --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing \
  --query 'PrefixLists[0].PrefixListId' --output text)"
if [ -z "$prefix_list_id" ] || [ "$prefix_list_id" = None ]; then
  echo "::error::No CloudFront origin-facing prefix list found in $AWS_REGION" >&2
  exit 1
fi

{
  echo "CFN_HostedZoneId=${zone_id#/hostedzone/}"
  echo "CFN_CloudFrontPrefixListId=$prefix_list_id"
} >>"${GITHUB_ENV:?resolve-inputs.sh only runs in GitHub Actions, where GITHUB_ENV is set}"

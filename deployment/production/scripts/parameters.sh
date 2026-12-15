#!/usr/bin/env bash
#
# The contract between the infrastructure and the deployment: the SSM parameters
# forseti-production-infrastructure-<name> that the infrastructure stacks
# publish. The deployment stacks name them as the defaults of their parameters;
# the deployment scripts read them with infrastructure_parameter, and the deploy
# workflow exports webapp_parameters to build and upload the webapp.
#
# Sourced by the other deployment scripts.

infrastructure_parameter_prefix="forseti-production-infrastructure-"
# shellcheck disable=SC2034 # used by the scripts that source this file
webapp_parameters=(core-endpoint webapp-endpoint rum-app-monitor-id rum-identity-pool-id
  webapp-bucket-name webapp-cloudfront-distribution-id)
deployment_stacks_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../stacks" && pwd)"

infrastructure_parameter() {
  aws ssm get-parameter --name "${infrastructure_parameter_prefix}$1" \
    --query Parameter.Value --output text
}

required_infrastructure_parameters() {
  {
    grep -ho "Default: ${infrastructure_parameter_prefix}[a-z0-9-]*" "$deployment_stacks_dir"/*.yaml |
      cut -d' ' -f2
    printf "${infrastructure_parameter_prefix}%s\n" "${webapp_parameters[@]}"
  } | sort -u
}

missing_infrastructure_parameters() {
  local names i
  mapfile -t names < <(required_infrastructure_parameters)
  for ((i = 0; i < ${#names[@]}; i += 10)); do
    aws ssm get-parameters --names "${names[@]:i:10}" --query InvalidParameters --output json |
      jq -r '.[]'
  done
}

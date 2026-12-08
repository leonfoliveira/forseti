variable "aws_region" {
  description = "The AWS region to deploy resources in"
  type        = string
}

variable "domain_name" {
  description = "The domain of the existing Route 53 public hosted zone, e.g. forsetijudge.com"
  type        = string
}

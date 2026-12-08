variable "app_name" {
  description = "The name of the application"
  type        = string
}

variable "environment" {
  description = "The environment to deploy resources in"
  type        = string
}

variable "webapp_bucket_id" {
  description = "The ID of the webapp S3 bucket"
  type        = string
}

variable "webapp_bucket_arn" {
  description = "The ARN of the webapp S3 bucket"
  type        = string
}

variable "webapp_bucket_regional_domain_name" {
  description = "The regional domain name of the webapp S3 bucket"
  type        = string
}

variable "domain_name" {
  description = "The domain of the Route 53 public hosted zone"
  type        = string
}

variable "hosted_zone_id" {
  description = "The ID of the Route 53 public hosted zone"
  type        = string
}

variable "certificate_arn" {
  description = "The ARN of the wildcard ACM certificate, in us-east-1"
  type        = string
}

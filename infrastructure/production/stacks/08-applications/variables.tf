variable "app_version" {
  description = "The version of the application"
  type        = string
}

variable "aws_region" {
  description = "The AWS region to deploy resources in"
  type        = string
}

variable "vpc_id" {
  description = "The ID of the VPC"
  type        = string
}

variable "public_subnet_ids" {
  description = "The IDs of the public subnets"
  type        = list(string)
}

variable "core_sg_id" {
  description = "The ID of the core security group"
  type        = string
}

variable "autojudge_sg_id" {
  description = "The ID of the autojudge security group"
  type        = string
}

variable "core_migration_image" {
  description = "The core migration (Flyway) container image repository, without tag"
  type        = string
}

variable "core_image" {
  description = "The core container image repository, without tag"
  type        = string
}

variable "autojudge_image" {
  description = "The autojudge container image repository, without tag"
  type        = string
}

variable "autojudge_ami_id" {
  description = "The AMI ID for the AutoJudge EC2 instance"
  type        = string
}

variable "core_bucket_name" {
  description = "The name of the core S3 bucket"
  type        = string
}

variable "core_bucket_arn" {
  description = "The ARN of the core S3 bucket"
  type        = string
}

variable "core_db_endpoint" {
  description = "The hostname of the core database"
  type        = string
}

variable "core_db_port" {
  description = "The port of the core database"
  type        = number
}

variable "core_db_name" {
  description = "The name of the core database"
  type        = string
}

variable "core_db_username" {
  description = "The username for the core database"
  type        = string
}

variable "core_db_password_arn" {
  description = "The ARN of the SSM parameter containing the core database password"
  type        = string
}

variable "core_cache_endpoint" {
  description = "The endpoint of the core cache"
  type        = string
}

variable "core_cache_port" {
  description = "The port of the core cache"
  type        = number
}

variable "submission_queue_url" {
  description = "The URL of the submission SQS queue"
  type        = string
}

variable "submission_queue_arn" {
  description = "The ARN of the submission SQS queue"
  type        = string
}

variable "submission_failed_queue_url" {
  description = "The URL of the submission failed SQS queue"
  type        = string
}

variable "submission_failed_queue_arn" {
  description = "The ARN of the submission failed SQS queue"
  type        = string
}

variable "submission_judged_queue_url" {
  description = "The URL of the submission judged SQS queue"
  type        = string
}

variable "submission_judged_queue_arn" {
  description = "The ARN of the submission judged SQS queue"
  type        = string
}

variable "auto_freeze_queue_url" {
  description = "The URL of the auto freeze SQS queue"
  type        = string
}

variable "auto_freeze_queue_arn" {
  description = "The ARN of the auto freeze SQS queue"
  type        = string
}

variable "otel_endpoint" {
  description = "The endpoint of the OTEL collector"
  type        = string
}

variable "root_password_parameter" {
  description = "The name of the SSM parameter containing the root password"
  type        = string
}

variable "root_password_parameter_arn" {
  description = "The ARN of the SSM parameter containing the root password"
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

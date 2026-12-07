variable "app_name" {
  description = "The name of the application"
  type        = string
}

variable "app_version" {
  description = "The version of the application, used as the telemetry image tag"
  type        = string
}

variable "aws_region" {
  description = "The AWS region to deploy resources in"
  type        = string
}

variable "environment" {
  description = "The environment to deploy resources in"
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

variable "otel_lgtm_image" {
  description = "The OTEL-LGTM container image repository, without tag"
  type        = string
}

variable "core_sg_id" {
  description = "The ID of the core security group"
  type        = string
}

variable "autojudge_sg_id" {
  description = "The ID of the autojudge security group"
  type        = string
}

variable "root_password_parameter_arn" {
  description = "The ARN of the SSM parameter containing the root password"
  type        = string
}

variable "telemetry_bucket_name" {
  description = "The name of the S3 bucket where Loki, Mimir and Tempo store their data"
  type        = string
}

variable "telemetry_bucket_arn" {
  description = "The ARN of the S3 bucket where Loki, Mimir and Tempo store their data"
  type        = string
}

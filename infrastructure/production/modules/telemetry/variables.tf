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

variable "alloy_image" {
  description = "The Alloy container image repository, without tag"
  type        = string
}

variable "loki_image" {
  description = "The Loki container image repository, without tag"
  type        = string
}

variable "mimir_image" {
  description = "The Mimir container image repository, without tag"
  type        = string
}

variable "tempo_image" {
  description = "The Tempo container image repository, without tag"
  type        = string
}

variable "grafana_image" {
  description = "The Grafana container image repository, without tag"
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

variable "environment" {
  description = "Environment name and Spring profile."
  type        = string
}

variable "name" {
  description = "Project name used in resource names."
  type        = string
}

variable "image" {
  description = "Core container image URI, including a tag or digest."
  type        = string

  validation {
    condition     = length(trimspace(var.image)) > 0
    error_message = "A Core image URI must be provided."
  }
}

variable "migration_image" {
  description = "Flyway migration container image URI, including a tag or digest."
  type        = string

  validation {
    condition     = length(trimspace(var.migration_image)) > 0
    error_message = "A migration image URI must be provided."
  }
}

variable "region" {
  description = "AWS region."
  type        = string
}

variable "vpc_id" {
  description = "VPC ID."
  type        = string
}

variable "public_subnet_ids" {
  description = "Public subnet IDs for the load balancer."
  type        = list(string)
}

variable "private_subnet_ids" {
  description = "Private subnet IDs for ECS tasks."
  type        = list(string)
}

variable "db_endpoint" {
  description = "PostgreSQL host."
  type        = string
}

variable "db_port" {
  description = "PostgreSQL port."
  type        = number
}

variable "db_name" {
  description = "PostgreSQL database name."
  type        = string
}

variable "db_user" {
  description = "PostgreSQL master username."
  type        = string
}

variable "db_secret_arn" {
  description = "ARN of the RDS-managed master user secret."
  type        = string
}

variable "redis_endpoint" {
  description = "Redis primary endpoint."
  type        = string
}

variable "redis_port" {
  description = "Redis port."
  type        = number
}

variable "bucket_name" {
  description = "Core S3 bucket name."
  type        = string
}

variable "queue_urls" {
  description = "SQS queue URLs keyed by logical name."
  type        = map(string)
}

variable "queue_arns" {
  description = "SQS queue ARNs keyed by logical name."
  type        = map(string)
}

variable "root_password_secret_arn" {
  description = "ARN of an existing Secrets Manager secret containing the root password."
  type        = string
}

variable "allowed_origins" {
  description = "Browser origins permitted to access the API and core bucket."
  type        = list(string)

  validation {
    condition     = length(var.allowed_origins) > 0 && alltrue([for origin in var.allowed_origins : length(trimspace(origin)) > 0 && origin != "*"])
    error_message = "Provide at least one explicit browser origin."
  }
}

variable "desired_count" {
  description = "Number of Core tasks."
  type        = number

  validation {
    condition     = var.desired_count >= 0 && floor(var.desired_count) == var.desired_count
    error_message = "desired_count must be a non-negative integer."
  }
}

variable "cloudfront_price_class" {
  description = "CloudFront price class for the Core distribution."
  type        = string
  default     = "PriceClass_All"
}

variable "release_version" {
  description = "Release version reported by Core in its telemetry."
  type        = string
}

variable "otlp_endpoint" {
  description = "OTLP/HTTP endpoint of the telemetry collector."
  type        = string
}

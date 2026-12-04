variable "environment" {
  description = "Environment name, used as prefix of the resource names and as the telemetry environment label."
  type        = string
}

variable "name" {
  description = "Project name used in resource names."
  type        = string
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
  description = "Private subnet IDs for the telemetry tasks."
  type        = list(string)
}

variable "images" {
  description = "Telemetry image URIs, including a tag or digest, built from infrastructure/telemetry/Dockerfile."
  type = object({
    loki    = string
    mimir   = string
    tempo   = string
    alloy   = string
    grafana = string
  })
}

variable "bucket_names" {
  description = "S3 buckets storing logs (loki), metrics (mimir) and traces (tempo)."
  type = object({
    loki  = string
    mimir = string
    tempo = string
  })
}

variable "otlp_client_security_group_ids" {
  description = "Security groups allowed to send OTLP data to Alloy."
  type        = list(string)
}

variable "faro_allowed_origins" {
  description = "Browser origins allowed to send Faro data to Alloy."
  type        = list(string)

  validation {
    condition     = length(var.faro_allowed_origins) > 0 && alltrue([for origin in var.faro_allowed_origins : length(trimspace(origin)) > 0 && origin != "*" && !strcontains(origin, ",")])
    error_message = "Provide at least one explicit browser origin without commas."
  }
}

variable "grafana_admin_password_secret_arn" {
  description = "ARN of the Secrets Manager secret holding the Grafana admin password."
  type        = string
}

variable "retention_days" {
  description = "Days of logs, metrics and traces kept in S3."
  type        = number
  default     = 30

  validation {
    condition     = var.retention_days >= 1 && floor(var.retention_days) == var.retention_days
    error_message = "retention_days must be a positive integer."
  }
}

variable "cloudfront_price_class" {
  description = "CloudFront price class for the Grafana and Faro distribution."
  type        = string
  default     = "PriceClass_All"
}

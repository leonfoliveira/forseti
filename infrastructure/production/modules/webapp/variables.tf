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

variable "core_origin_domain" {
  description = "The public DNS name of the Core host, used as the API origin"
  type        = string
}

variable "faro_origin_domain" {
  description = "The public DNS name of the telemetry host, used as the Faro collector origin"
  type        = string
}

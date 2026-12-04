variable "environment" {
  description = "Environment name used in resource names."
  type        = string
}

variable "name" {
  description = "Project name used in resource names."
  type        = string
}

variable "bucket_name" {
  description = "Webapp S3 bucket name containing the built static files."
  type        = string
}

variable "bucket_arn" {
  description = "Webapp S3 bucket ARN."
  type        = string
}

variable "bucket_regional_domain_name" {
  description = "Webapp S3 bucket regional domain name."
  type        = string
}

variable "cloudfront_price_class" {
  description = "CloudFront price class for the webapp distribution."
  type        = string
  default     = "PriceClass_All"
}

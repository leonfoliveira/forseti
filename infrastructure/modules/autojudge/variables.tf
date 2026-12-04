variable "environment" {
  description = "Environment name."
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

variable "image" {
  description = "Autojudge container image URI including a tag or digest."
  type        = string
}

variable "ami_id" {
  description = "Custom x86_64 ECS-optimized AMI with Docker and all language sandbox images preloaded."
  type        = string
}

variable "sandbox_version" {
  description = "Tag of the preloaded forseti-sb language images, passed to Autojudge as VERSION."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$", var.sandbox_version))
    error_message = "sandbox_version must be a valid Docker image tag."
  }
}

variable "vpc_id" {
  description = "VPC ID."
  type        = string
}

variable "private_subnet_ids" {
  description = "Private subnet IDs for the dedicated EC2 hosts."
  type        = list(string)
}

variable "bucket_name" {
  description = "Core S3 bucket containing submission attachments."
  type        = string
}

variable "queue_names" {
  description = "Logical queue names keyed by their purpose."
  type        = map(string)
}

variable "queue_urls" {
  description = "SQS URLs keyed by logical queue name."
  type        = map(string)
}

variable "queue_arns" {
  description = "SQS ARNs keyed by logical queue name."
  type        = map(string)
}

variable "workers" {
  description = "Number of worker processes per Autojudge task."
  type        = number

  validation {
    condition     = var.workers >= 0 && floor(var.workers) == var.workers
    error_message = "workers must be a non-negative integer."
  }
}

variable "min_count" {
  description = "Minimum number of Autojudge tasks and dedicated EC2 hosts."
  type        = number

  validation {
    condition     = var.min_count >= 1 && floor(var.min_count) == var.min_count
    error_message = "min_count must be a positive integer; queue-based target tracking cannot scale out from zero tasks."
  }
}

variable "max_count" {
  description = "Maximum number of Autojudge tasks and dedicated EC2 hosts."
  type        = number

  validation {
    condition     = var.max_count >= 1 && floor(var.max_count) == var.max_count
    error_message = "max_count must be a positive integer."
  }
}

variable "desired_messages_by_replica" {
  description = "Target number of submission-queue messages (waiting and in flight) per Autojudge replica; the service scales to keep this ratio."
  type        = number

  validation {
    condition     = var.desired_messages_by_replica > 0
    error_message = "desired_messages_by_replica must be greater than zero."
  }
}

variable "otlp_endpoint" {
  description = "OTLP/HTTP endpoint of the telemetry collector."
  type        = string
}

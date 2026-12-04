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

variable "subnet_ids" {
  description = "Public subnet IDs for the dedicated EC2 hosts; their public IP gives the tasks internet access."
  type        = list(string)
}

variable "instance_type" {
  description = "x86_64 EC2 instance type of the dedicated hosts; the AMI is built on the same type."
  type        = string
  default     = "m7i-flex.large"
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
    error_message = "min_count must be a positive integer."
  }
}

variable "max_count" {
  description = "Maximum number of Autojudge tasks and dedicated EC2 hosts."
  type        = number

  validation {
    condition     = var.max_count >= 1 && var.max_count <= 20 && floor(var.max_count) == var.max_count
    error_message = "max_count must be an integer between 1 and 20, the limit of scaling policy steps."
  }
}

variable "desired_messages_by_replica" {
  description = "Submission-queue messages (waiting and in flight) per Autojudge replica; each multiple of it in the backlog adds a replica."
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

variable "region" {
  description = "AWS region of the production environment."
  type        = string
  default     = "us-east-1"
}

variable "core_image" {
  description = "Core container image URI (build from the current applications/core source)."
  type        = string
}

variable "core_migration_image" {
  description = "Flyway migration image URI containing the current applications/core migrations."
  type        = string
}

variable "release_version" {
  description = "Release version reported in the telemetry of Core."
  type        = string
}

variable "core_allowed_origins" {
  description = "Additional browser origins for the Core API and S3 uploads; the webapp CloudFront origin is always allowed."
  type        = list(string)
  default     = []
}

variable "core_desired_count" {
  description = "Number of Core tasks; set to zero while preparing the database."
  type        = number
  default     = 2

  validation {
    condition     = var.core_desired_count >= 0 && floor(var.core_desired_count) == var.core_desired_count
    error_message = "core_desired_count must be a non-negative integer."
  }
}

variable "autojudge_image" {
  description = "Autojudge container image URI including a tag or digest."
  type        = string
}

variable "autojudge_ami_id" {
  description = "Custom x86_64 ECS-optimized AMI with the language sandbox images preloaded."
  type        = string
}

variable "autojudge_sandbox_version" {
  description = "Tag of all preloaded forseti-sb language images."
  type        = string
}

variable "autojudge_workers" {
  description = "Number of worker processes per Autojudge task."
  type        = number

  validation {
    condition     = var.autojudge_workers >= 0 && floor(var.autojudge_workers) == var.autojudge_workers
    error_message = "autojudge_workers must be a non-negative integer."
  }
}

variable "autojudge_min_count" {
  description = "Minimum number of Autojudge tasks and dedicated EC2 hosts."
  type        = number

  validation {
    condition     = var.autojudge_min_count >= 1 && floor(var.autojudge_min_count) == var.autojudge_min_count
    error_message = "autojudge_min_count must be a positive integer."
  }
}

variable "autojudge_max_count" {
  description = "Maximum number of Autojudge tasks and dedicated EC2 hosts."
  type        = number

  validation {
    condition     = var.autojudge_max_count >= 1 && floor(var.autojudge_max_count) == var.autojudge_max_count
    error_message = "autojudge_max_count must be a positive integer."
  }
}

variable "autojudge_desired_messages_by_replica" {
  description = "Target number of submission-queue messages (waiting and in flight) per Autojudge replica."
  type        = number

  validation {
    condition     = var.autojudge_desired_messages_by_replica > 0
    error_message = "autojudge_desired_messages_by_replica must be greater than zero."
  }
}

variable "telemetry_images" {
  description = "Telemetry image URIs, including a tag or digest, built from infrastructure/telemetry/Dockerfile."
  type = object({
    loki    = string
    mimir   = string
    tempo   = string
    alloy   = string
    grafana = string
  })
}

variable "telemetry_retention_days" {
  description = "Days of logs, metrics and traces kept by Loki, Mimir and Tempo."
  type        = number
  default     = 30
}

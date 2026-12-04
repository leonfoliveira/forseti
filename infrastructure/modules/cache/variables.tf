variable "environment" {
  description = "Environment name, used as a prefix for cache resources."
  type        = string
}

variable "name" {
  description = "Project name, used as a prefix for cache resources."
  type        = string
}

variable "vpc_id" {
  description = "ID of the VPC that contains the cache."
  type        = string
}

variable "core_sg_id" {
  description = "Security group ID of the Core tasks allowed to connect to Redis."
  type        = string
}

variable "private_subnet_ids" {
  description = "Private subnet IDs for the cache subnet group."
  type        = list(string)

  validation {
    condition     = length(var.private_subnet_ids) >= 2
    error_message = "At least two private subnet IDs must be provided."
  }
}

variable "node_type" {
  description = "ElastiCache node type."
  type        = string
}

variable "num_cache_clusters" {
  description = "Number of nodes in the Redis replication group."
  type        = number

  validation {
    condition     = var.num_cache_clusters >= 1
    error_message = "At least one cache node must be configured."
  }
}

variable "multi_az_enabled" {
  description = "Whether to enable Multi-AZ failover for the replication group."
  type        = bool
}

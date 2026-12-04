variable "environment" {
  description = "Environment name, used as a prefix for database resources."
  type        = string
}

variable "name" {
  description = "Project name, used as a prefix for database resources."
  type        = string
}

variable "vpc_id" {
  description = "ID of the VPC that contains the database."
  type        = string
}

variable "private_subnet_ids" {
  description = "Private subnet IDs for the database subnet group."
  type        = list(string)

  validation {
    condition     = length(var.private_subnet_ids) >= 2
    error_message = "At least two private subnet IDs must be provided."
  }
}

variable "core_sg_id" {
  description = "Security group ID of the Core hosts allowed to connect to PostgreSQL."
  type        = string
}

variable "instance_class" {
  description = "RDS DB instance class."
  type        = string
}

variable "multi_az" {
  description = "Whether to deploy a standby instance in another availability zone."
  type        = bool
}

variable "backup_retention_period" {
  description = "Number of days to retain automated backups. Free plan accounts allow at most 1."
  type        = number
  default     = 1
}

variable "deletion_protection" {
  description = "Whether to prevent accidental deletion of the database."
  type        = bool
}

variable "skip_final_snapshot" {
  description = "Whether to skip a final snapshot when the database is deleted."
  type        = bool
}

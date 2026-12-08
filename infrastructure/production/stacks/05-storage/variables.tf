variable "aws_region" {
  description = "The AWS region to deploy resources in"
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

variable "core_db_sg_id" {
  description = "The ID of the core DB security group"
  type        = string
}

variable "core_sg_id" {
  description = "The ID of the core security group"
  type        = string
}

variable "core_cache_sg_id" {
  description = "The ID of the core cache security group"
  type        = string
}

variable "core_db_password" {
  description = "The master password of the core database"
  type        = string
  sensitive   = true
}

variable "domain_name" {
  description = "The domain of the Route 53 public hosted zone"
  type        = string
}

variable "hosted_zone_id" {
  description = "The ID of the Route 53 public hosted zone"
  type        = string
}

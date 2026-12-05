variable "app_name" {
  description = "The name of the application"
  type        = string
}

variable "environment" {
  description = "The environment to deploy resources in"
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

variable "alloy_image" {
  description = "The Alloy container image"
  type        = string
}

variable "loki_image" {
  description = "The Loki container image"
  type        = string
}

variable "mimir_image" {
  description = "The Mimir container image"
  type        = string
}

variable "tempo_image" {
  description = "The Tempo container image"
  type        = string
}

variable "grafana_image" {
  description = "The Grafana container image"
  type        = string
}

variable "core_sg_id" {
  description = "The ID of the core security group"
  type        = string
}

variable "autojudge_sg_id" {
  description = "The ID of the autojudge security group"
  type        = string
}

variable "root_password_parameter_arn" {
  description = "The ARN of the SSM parameter containing the root password"
  type        = string
}

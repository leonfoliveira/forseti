variable "app_version" {
  description = "The version of the application"
  type        = string
}

variable "aws_region" {
  description = "The AWS region to deploy resources in"
  type        = string
}

variable "autojudge_ami_id" {
  description = "The AMI ID for the AutoJudge EC2 instance"
  type        = string
}

variable "autojudge_image" {
  description = "The Docker image repository for the AutoJudge service, without tag"
  type        = string
}

variable "core_image" {
  description = "The Docker image repository for the Core service, without tag"
  type        = string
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

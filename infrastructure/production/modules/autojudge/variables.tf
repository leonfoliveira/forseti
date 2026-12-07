variable "app_name" {
  description = "The name of the application"
  type        = string
}

variable "app_version" {
  description = "The version of the application"
  type        = string
}

variable "environment" {
  description = "The environment to deploy resources in"
  type        = string
}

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

variable "autojudge_sg_id" {
  description = "The ID of the autojudge security group"
  type        = string
}

variable "autojudge_ami_id" {
  description = "The AMI ID for the AutoJudge EC2 instance"
  type        = string
}

variable "autojudge_image" {
  description = "The autojudge container image repository, without tag"
  type        = string
}

variable "core_bucket_name" {
  description = "The name of the core S3 bucket"
  type        = string
}

variable "core_bucket_arn" {
  description = "The ARN of the core S3 bucket"
  type        = string
}

variable "submission_queue_url" {
  description = "The URL of the submission SQS queue"
  type        = string
}

variable "submission_queue_arn" {
  description = "The ARN of the submission SQS queue"
  type        = string
}

variable "submission_judged_queue_url" {
  description = "The URL of the submission judged SQS queue"
  type        = string
}

variable "submission_judged_queue_arn" {
  description = "The ARN of the submission judged SQS queue"
  type        = string
}

variable "otel_endpoint" {
  description = "The endpoint of the OTEL collector"
  type        = string
}

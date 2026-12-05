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

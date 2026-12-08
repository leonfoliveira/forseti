variable "app_name" {
  description = "The name of the application"
  type        = string
}

variable "environment" {
  description = "The environment to deploy resources in"
  type        = string
}

variable "domain_name" {
  description = "The domain of the existing Route 53 public hosted zone, e.g. forsetijudge.com"
  type        = string
}

variable "environment" {
  description = "Environment name, used as a prefix for bucket names."
  type        = string
}

variable "name" {
  description = "Project name, used as a prefix for bucket names."
  type        = string
}

variable "allowed_origins" {
  description = "List of allowed origins for CORS configuration."
  type        = list(string)
}

variable "environment" {
  description = "Environment name, used as a prefix for repository names."
  type        = string
}

variable "name" {
  description = "Project name, used as a prefix for repository names."
  type        = string
}

variable "image_tag_mutability" {
  description = "Tag mutability of the repositories; use IMMUTABLE for release tags and MUTABLE for moving tags such as latest."
  type        = string

  validation {
    condition     = contains(["MUTABLE", "IMMUTABLE"], var.image_tag_mutability)
    error_message = "image_tag_mutability must be MUTABLE or IMMUTABLE."
  }
}

variable "untagged_image_count" {
  description = "Number of untagged images kept per repository; older untagged images expire."
  type        = number
  default     = 10

  validation {
    condition     = var.untagged_image_count >= 1 && floor(var.untagged_image_count) == var.untagged_image_count
    error_message = "untagged_image_count must be a positive integer."
  }
}

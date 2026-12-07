output "root_password_parameter" {
  value       = module.secrets.root_password_parameter_name
  description = "The name of the root password SSM parameter"
}

output "root_password_parameter_arn" {
  value       = module.secrets.root_password_parameter_arn
  description = "The ARN of the root password SSM parameter"
}

output "core_db_password" {
  value       = module.secrets.db_password
  description = "The core database master password"
  sensitive   = true
}

output "core_db_password_arn" {
  value       = module.secrets.db_password_parameter_arn
  description = "The ARN of the core database password SSM parameter"
}

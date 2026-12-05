output "root_password_parameter_name" {
  value       = aws_ssm_parameter.root_password.name
  description = "The name of the root password SSM parameter"
}

output "root_password_parameter_arn" {
  value       = aws_ssm_parameter.root_password.arn
  description = "The ARN of the root password SSM parameter"
}

output "db_password" {
  value       = random_password.db.result
  description = "The core database master password"
  sensitive   = true
}

output "db_password_parameter_arn" {
  value       = aws_ssm_parameter.db_password.arn
  description = "The ARN of the core database password SSM parameter"
}

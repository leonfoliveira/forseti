output "endpoint" {
  description = "Address of the PostgreSQL instance."
  value       = aws_db_instance.core.address
}

output "port" {
  description = "Port of the PostgreSQL instance."
  value       = aws_db_instance.core.port
}

output "database_name" {
  description = "Name of the application database."
  value       = aws_db_instance.core.db_name
}

output "username" {
  description = "PostgreSQL master username."
  value       = aws_db_instance.core.username
}

output "password_parameter_name" {
  description = "Name of the SSM parameter holding the PostgreSQL master password."
  value       = aws_ssm_parameter.core_password.name
}

output "password_parameter_arn" {
  description = "ARN of the SSM parameter holding the PostgreSQL master password."
  value       = aws_ssm_parameter.core_password.arn
}

output "security_group_id" {
  description = "Security group ID attached to the RDS instance."
  value       = aws_security_group.core.id
}

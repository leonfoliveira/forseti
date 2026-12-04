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

output "master_user_secret_arn" {
  description = "ARN of the RDS-managed master-user secret in Secrets Manager."
  value       = aws_db_instance.core.master_user_secret[0].secret_arn
}

output "security_group_id" {
  description = "Security group ID attached to the RDS instance."
  value       = aws_security_group.core.id
}

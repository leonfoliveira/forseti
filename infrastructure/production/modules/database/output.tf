output "core_db_endpoint" {
  value       = aws_db_instance.core.address
  description = "The hostname of the database instance"
}

output "core_db_port" {
  value       = aws_db_instance.core.port
  description = "The port of the database instance"
}

output "core_db_name" {
  value       = aws_db_instance.core.db_name
  description = "The name of the database"
}

output "core_db_username" {
  value       = aws_db_instance.core.username
  description = "The master username of the database instance"
}

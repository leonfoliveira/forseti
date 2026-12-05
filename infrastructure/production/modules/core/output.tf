output "core_sg_id" {
  value       = aws_security_group.core.id
  description = "The ID of the core security group"
}

output "core_endpoint" {
  value       = "http://${aws_eip.core.public_ip}"
  description = "The public endpoint of the core application"
}

output "core_cluster_name" {
  value       = aws_ecs_cluster.core.name
  description = "The name of the core ECS cluster"
}

output "core_migration_task_definition_arn" {
  value       = aws_ecs_task_definition.migration.arn
  description = "The ARN of the Flyway migration task definition"
}

output "core_migration_log_group_name" {
  value       = aws_cloudwatch_log_group.migration.name
  description = "The CloudWatch log group of the Flyway migration task"
}

output "core_domain_name" {
  value       = aws_eip.core.public_dns
  description = "The public DNS name of the core host"
}

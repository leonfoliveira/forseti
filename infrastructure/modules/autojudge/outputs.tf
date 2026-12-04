output "cluster_name" {
  description = "Dedicated Autojudge ECS cluster name."
  value       = aws_ecs_cluster.this.name
}

output "service_name" {
  description = "Autojudge ECS service name."
  value       = aws_ecs_service.this.name
}

output "log_group_name" {
  description = "CloudWatch log group of the Autojudge tasks."
  value       = aws_cloudwatch_log_group.this.name
}

output "security_group_id" {
  description = "Security group ID of the dedicated Autojudge hosts."
  value       = aws_security_group.host.id
}

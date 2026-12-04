output "cluster_name" {
  description = "Dedicated Autojudge ECS cluster name."
  value       = aws_ecs_cluster.this.name
}

output "service_name" {
  description = "Autojudge ECS service name."
  value       = aws_ecs_service.this.name
}

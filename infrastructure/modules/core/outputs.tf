output "load_balancer_dns_name" {
  description = "Public DNS name of the Core load balancer."
  value       = aws_lb.this.dns_name
}

output "cluster_name" {
  description = "ECS cluster name."
  value       = aws_ecs_cluster.this.name
}

output "service_name" {
  description = "ECS service name."
  value       = aws_ecs_service.this.name
}

output "security_group_id" {
  description = "Security group ID of the Core hosts."
  value       = aws_security_group.host.id
}

output "load_balancer_listener_arn" {
  description = "ARN of the load balancer HTTP listener, shared with the telemetry module."
  value       = aws_lb_listener.http.arn
}

output "load_balancer_security_group_id" {
  description = "Security group ID of the load balancer."
  value       = aws_security_group.alb.id
}

output "cloudfront_domain_name" {
  description = "Domain name of the Core CloudFront distribution."
  value       = aws_cloudfront_distribution.this.domain_name
}

output "cloudfront_distribution_id" {
  description = "ID of the Core CloudFront distribution."
  value       = aws_cloudfront_distribution.this.id
}

output "log_group_name" {
  description = "CloudWatch log group of the Core tasks."
  value       = aws_cloudwatch_log_group.this.name
}

output "migration_task_definition_arn" {
  description = "ARN of the Flyway migration task definition."
  value       = aws_ecs_task_definition.migration.arn
}

output "migration_log_group_name" {
  description = "CloudWatch log group of the Flyway migration task."
  value       = aws_cloudwatch_log_group.migration.name
}

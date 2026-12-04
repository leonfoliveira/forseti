output "grafana_url" {
  description = "Public HTTPS URL of Grafana."
  value       = "https://${aws_cloudfront_distribution.this.domain_name}"
}

output "faro_url" {
  description = "Public HTTPS URL of the Faro receiver used by the webapp."
  value       = "https://${aws_cloudfront_distribution.this.domain_name}/collect"
}

output "otlp_endpoint" {
  description = "Private OTLP/HTTP endpoint of Alloy for the instrumented services."
  value       = "http://alloy.${aws_service_discovery_private_dns_namespace.this.name}:4318"
}

output "cloudfront_distribution_id" {
  description = "ID of the Grafana and Faro CloudFront distribution."
  value       = aws_cloudfront_distribution.this.id
}

output "cluster_name" {
  description = "Telemetry ECS cluster name."
  value       = aws_ecs_cluster.this.name
}

output "log_group_name" {
  description = "CloudWatch log group of the telemetry tasks."
  value       = aws_cloudwatch_log_group.this.name
}

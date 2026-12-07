output "otel_endpoint" {
  value       = "http://${aws_eip.telemetry.public_dns}:4318"
  description = "The OTLP endpoint of OTEL collector"
}

output "faro_endpoint" {
  value       = "http://${aws_eip.telemetry.public_dns}:12347"
  description = "The public Faro endpoint of OTEL collector"
}

output "grafana_endpoint" {
  value       = "http://${aws_eip.telemetry.public_dns}:3000"
  description = "The public Grafana endpoint"
}

output "faro_domain" {
  value       = aws_eip.telemetry.public_dns
  description = "The public domain of the Faro of OTEL collector"
}

output "otel_logs_log_group" {
  value       = aws_cloudwatch_log_group.otel_logs.name
  description = "The CloudWatch log group where the collector copies OTLP logs"
}

output "otel_metrics_log_group" {
  value       = aws_cloudwatch_log_group.otel_metrics.name
  description = "The CloudWatch log group where the collector writes metrics in Embedded Metric Format"
}

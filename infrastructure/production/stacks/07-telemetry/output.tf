output "otel_endpoint" {
  value       = module.telemetry.otel_endpoint
  description = "The OTLP endpoint of OTEL collector"
}

output "faro_endpoint" {
  value       = module.telemetry.faro_endpoint
  description = "The public Faro endpoint of OTEL collector"
}

output "faro_domain_name" {
  value       = module.telemetry.faro_domain
  description = "The public DNS name of the telemetry host"
}

output "grafana_endpoint" {
  value       = module.telemetry.grafana_endpoint
  description = "The public Grafana endpoint"
}

output "otel_logs_log_group" {
  value       = module.telemetry.otel_logs_log_group
  description = "The CloudWatch log group where the collector copies OTLP logs"
}

output "otel_metrics_log_group" {
  value       = module.telemetry.otel_metrics_log_group
  description = "The CloudWatch log group where the collector writes metrics in Embedded Metric Format"
}

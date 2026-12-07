output "otel_endpoint" {
  value       = module.telemetry.otel_endpoint
  description = "The OTLP endpoint of OTEL collector"
}

output "faro_endpoint" {
  value       = module.telemetry.faro_endpoint
  description = "The public Faro endpoint of OTEL collector"
}

output "faro_domain_name" {
  value       = module.telemetry.faro_domain_name
  description = "The public DNS name of the telemetry host"
}

output "grafana_endpoint" {
  value       = module.telemetry.grafana_endpoint
  description = "The public Grafana endpoint"
}

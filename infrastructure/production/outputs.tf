output "core_endpoint" {
  value       = module.core.core_endpoint
  description = "The public endpoint of the core application"
}

output "webapp_domain_name" {
  value       = module.webapp.webapp_cloudfront_domain_name
  description = "The domain name of the webapp"
}

output "grafana_endpoint" {
  value       = module.telemetry.grafana_endpoint
  description = "The public Grafana endpoint"
}

output "faro_endpoint" {
  value       = module.telemetry.faro_endpoint
  description = "The public Faro endpoint"
}

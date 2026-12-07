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

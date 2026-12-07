output "otel_endpoint" {
  value       = "http://${aws_instance.telemetry.private_ip}:4318"
  description = "The OTLP endpoint of OTEL collector"
}

output "faro_endpoint" {
  value       = "http://${aws_eip.telemetry.public_ip}:12347"
  description = "The public Faro endpoint of OTEL collector"
}

output "faro_domain_name" {
  value       = aws_eip.telemetry.public_dns
  description = "The public DNS name of the telemetry host"
}

output "grafana_endpoint" {
  value       = "http://${aws_eip.telemetry.public_ip}:3000"
  description = "The public Grafana endpoint"
}

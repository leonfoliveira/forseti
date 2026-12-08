output "core_endpoint" {
  value       = "https://api.${var.domain_name}"
  description = "The public endpoint of the core application"
}

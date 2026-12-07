output "core_endpoint" {
  value       = "http://${aws_eip.core.public_dns}"
  description = "The public endpoint of the core application"
}

output "core_domain" {
  value       = aws_eip.core.public_dns
  description = "The public domain of the core application"
}

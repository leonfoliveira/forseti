output "core_sg_id" {
  value       = aws_security_group.core.id
  description = "The ID of the core security group"
}

output "core_endpoint" {
  value       = "http://${aws_eip.core.public_dns}"
  description = "The public endpoint of the core application"
}

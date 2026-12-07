output "core_sg_id" {
  value       = module.core.core_sg_id
  description = "The ID of the core security group"
}

output "autojudge_sg_id" {
  value       = aws_security_group.autojudge.id
  description = "The ID of the autojudge security group"
}

output "core_endpoint" {
  value       = module.core.core_endpoint
  description = "The public endpoint of the core application"
}


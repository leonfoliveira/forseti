output "core_db_sg_id" {
  value       = aws_security_group.core_db.id
  description = "ID of the core DB security group"
}

output "core_cache_sg_id" {
  value       = aws_security_group.core_cache.id
  description = "ID of the core cache security group"
}

output "telemetry_sg_id" {
  value       = aws_security_group.telemetry.id
  description = "ID of the telemetry security group"
}

output "core_sg_id" {
  value       = aws_security_group.core.id
  description = "ID of the core security group"
}

output "autojudge_sg_id" {
  value       = aws_security_group.autojudge.id
  description = "ID of the autojudge security group"
}

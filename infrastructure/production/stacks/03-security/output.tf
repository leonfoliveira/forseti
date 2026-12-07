output "core_db_sg_id" {
  value       = module.security_groups.core_db_sg_id
  description = "ID of the core DB security group"
}

output "core_cache_sg_id" {
  value       = module.security_groups.core_cache_sg_id
  description = "ID of the core cache security group"
}

output "telemetry_sg_id" {
  value       = module.security_groups.telemetry_sg_id
  description = "ID of the telemetry security group"
}

output "core_sg_id" {
  value       = module.security_groups.core_sg_id
  description = "ID of the core security group"
}

output "autojudge_sg_id" {
  value       = module.security_groups.autojudge_sg_id
  description = "ID of the autojudge security group"
}

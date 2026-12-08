output "core_bucket_name" {
  value       = module.buckets.core_bucket_name
  description = "Name of the core bucket"
}

output "core_bucket_arn" {
  value       = module.buckets.core_bucket_arn
  description = "ARN of the core bucket"
}

output "webapp_bucket_id" {
  value       = module.buckets.webapp_bucket_id
  description = "ID of the webapp bucket"
}

output "webapp_bucket_arn" {
  value       = module.buckets.webapp_bucket_arn
  description = "ARN of the webapp bucket"
}

output "webapp_bucket_regional_domain_name" {
  value       = module.buckets.webapp_bucket_regional_domain_name
  description = "Regional domain name of the webapp bucket"
}

output "telemetry_bucket_name" {
  value       = module.buckets.telemetry_bucket_name
  description = "Name of the telemetry bucket"
}

output "telemetry_bucket_arn" {
  value       = module.buckets.telemetry_bucket_arn
  description = "ARN of the telemetry bucket"
}

output "core_db_endpoint" {
  value       = module.database.core_db_endpoint
  description = "The hostname of the database instance"
}

output "core_db_port" {
  value       = module.database.core_db_port
  description = "The port of the database instance"
}

output "core_db_name" {
  value       = module.database.core_db_name
  description = "The name of the database"
}

output "core_db_username" {
  value       = module.database.core_db_username
  description = "The master username of the database instance"
}

output "core_cache_endpoint" {
  value       = module.cache.core_cache_endpoint
  description = "The endpoint of the cache node"
}

output "core_cache_port" {
  value       = module.cache.core_cache_port
  description = "The port of the cache cluster"
}

output "core_db_domain" {
  value       = module.database.core_db_domain
  description = "The custom DNS name of the database instance"
}

output "core_cache_domain" {
  value       = module.cache.core_cache_domain
  description = "The custom DNS name of the cache node"
}

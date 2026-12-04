output "vpc_id" {
  value = module.network.vpc_id
}

output "public_subnet_id" {
  value = module.network.public_subnet_ids[0]
}

output "private_subnet_id" {
  value = module.network.private_subnet_ids[0]
}

output "public_subnet_ids" {
  value = module.network.public_subnet_ids
}

output "private_subnet_ids" {
  value = module.network.private_subnet_ids
}

output "nat_public_ip" {
  value = module.network.nat_public_ip
}

output "s3_bucket_names" {
  value = module.storage.bucket_names
}

output "core_db_endpoint" {
  value = module.database.endpoint
}

output "core_db_port" {
  value = module.database.port
}

output "core_db_name" {
  value = module.database.database_name
}

output "core_db_master_user_secret_arn" {
  value = module.database.master_user_secret_arn
}

output "core_cache_primary_endpoint" {
  value = module.cache.endpoint
}

output "core_cache_port" {
  value = module.cache.port
}

output "sqs_queue_urls" {
  value = module.queues.queue_urls
}

output "sqs_queue_arns" {
  value = module.queues.queue_arns
}

output "core_load_balancer_dns_name" {
  value = module.core.load_balancer_dns_name
}

output "core_cloudfront_domain_name" {
  value = module.core.cloudfront_domain_name
}

output "core_cloudfront_distribution_id" {
  value = module.core.cloudfront_distribution_id
}

output "webapp_cloudfront_domain_name" {
  value = module.webapp.cloudfront_domain_name
}

output "webapp_cloudfront_distribution_id" {
  value = module.webapp.cloudfront_distribution_id
}

output "core_ecs_cluster_name" {
  value = module.core.cluster_name
}

output "core_ecs_service_name" {
  value = module.core.service_name
}

output "core_log_group_name" {
  value = module.core.log_group_name
}

output "core_root_password_secret_arn" {
  value = module.secrets.root_password_secret_arn
}

output "autojudge_ecs_cluster_name" {
  value = module.autojudge.cluster_name
}

output "autojudge_ecs_service_name" {
  value = module.autojudge.service_name
}

output "autojudge_log_group_name" {
  value = module.autojudge.log_group_name
}

output "ecr_repository_urls" {
  value = module.registry.repository_urls
}

output "webapp_bucket_name" {
  value = module.storage.bucket_names["webapp-bucket"]
}

output "core_task_security_group_id" {
  value = module.core.security_group_id
}

output "core_migration_task_definition_arn" {
  value = module.core.migration_task_definition_arn
}

output "core_migration_log_group_name" {
  value = module.core.migration_log_group_name
}

output "grafana_url" {
  value = module.telemetry.grafana_url
}

output "grafana_admin_password_secret_arn" {
  value = module.secrets.grafana_admin_password_secret_arn
}

output "telemetry_faro_url" {
  value = module.telemetry.faro_url
}

output "telemetry_cloudfront_distribution_id" {
  value = module.telemetry.cloudfront_distribution_id
}

output "telemetry_ecs_cluster_name" {
  value = module.telemetry.cluster_name
}

output "telemetry_log_group_name" {
  value = module.telemetry.log_group_name
}

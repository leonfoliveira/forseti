output "core_endpoint" {
  value       = module.core.core_endpoint
  description = "The public endpoint of the core application"
}

output "webapp_domain_name" {
  value       = module.webapp.webapp_cloudfront_domain_name
  description = "The domain name of the webapp"
}

output "core_cluster_name" {
  value       = module.core.core_cluster_name
  description = "The name of the core ECS cluster"
}

output "core_migration_task_definition_arn" {
  value       = module.core.core_migration_task_definition_arn
  description = "The ARN of the Flyway migration task definition"
}

output "core_migration_log_group_name" {
  value       = module.core.core_migration_log_group_name
  description = "The CloudWatch log group of the Flyway migration task"
}

output "webapp_bucket_name" {
  value       = module.buckets.webapp_bucket_id
  description = "The name of the webapp S3 bucket"
}

output "webapp_distribution_id" {
  value       = module.webapp.webapp_cloudfront_distribution_id
  description = "The ID of the webapp CloudFront distribution"
}

output "grafana_endpoint" {
  value       = module.telemetry.grafana_endpoint
  description = "The public Grafana endpoint"
}

output "faro_endpoint" {
  value       = module.telemetry.faro_endpoint
  description = "The public Faro endpoint"
}

output "repository_urls" {
  value = {
    core      = module.repositories.core_repository_url
    migration = module.repositories.migration_repository_url
    autojudge = module.repositories.autojudge_repository_url
    alloy     = module.repositories.alloy_repository_url
    loki      = module.repositories.loki_repository_url
    mimir     = module.repositories.mimir_repository_url
    tempo     = module.repositories.tempo_repository_url
    grafana   = module.repositories.grafana_repository_url
  }
  description = "The ECR repository URLs, without tag"
}

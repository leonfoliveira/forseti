output "autojudge_image" {
  value       = module.repositories.autojudge_repository
  description = "URL of the Autojudge ECR repository"
}

output "core_image" {
  value       = module.repositories.core_repository
  description = "URL of the Core ECR repository"
}

output "core_migration_image" {
  value       = module.repositories.core_migration_repository
  description = "URL of the Core migration ECR repository"
}

output "otel_lgtm_image" {
  value       = module.repositories.otel_lgtm_repository
  description = "URL of the Otel-LGTM ECR repository"
}

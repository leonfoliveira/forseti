output "autojudge_repository" {
  value       = aws_ecr_repository.autojudge.repository_url
  description = "URL of the Autojudge ECR repository"
}

output "core_repository" {
  value       = aws_ecr_repository.core.repository_url
  description = "URL of the Core ECR repository"
}

output "core_migration_repository" {
  value       = aws_ecr_repository.core_migration.repository_url
  description = "URL of the Core migration ECR repository"
}

output "otel_lgtm_repository" {
  value       = aws_ecr_repository.otel_lgtm.repository_url
  description = "URL of the Otel-LGTM ECR repository"
}

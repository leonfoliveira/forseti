output "autojudge_repository_url" {
  value       = aws_ecr_repository.autojudge.repository_url
  description = "URL of the Autojudge ECR repository"
}

output "core_repository_url" {
  value       = aws_ecr_repository.core.repository_url
  description = "URL of the Core ECR repository"
}

output "alloy_repository_url" {
  value       = aws_ecr_repository.alloy.repository_url
  description = "URL of the Alloy ECR repository"
}

output "loki_repository_url" {
  value       = aws_ecr_repository.loki.repository_url
  description = "URL of the Loki ECR repository"
}

output "mimir_repository_url" {
  value       = aws_ecr_repository.mimir.repository_url
  description = "URL of the Mimir ECR repository"
}

output "tempo_repository_url" {
  value       = aws_ecr_repository.tempo.repository_url
  description = "URL of the Tempo ECR repository"
}

output "grafana_repository_url" {
  value       = aws_ecr_repository.grafana.repository_url
  description = "URL of the Grafana ECR repository"
}

output "migration_repository_url" {
  value       = aws_ecr_repository.migration.repository_url
  description = "URL of the Flyway migration ECR repository"
}

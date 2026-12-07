output "autojudge_repository_url" {
  value       = aws_ecr_repository.autojudge.repository_url
  description = "URL of the Autojudge ECR repository"
}

output "core_repository_url" {
  value       = aws_ecr_repository.core.repository_url
  description = "URL of the Core ECR repository"
}

output "otel_lgtm_repository_url" {
  value       = aws_ecr_repository.otel-lgtm.repository_url
  description = "URL of the Otel-LGTM ECR repository"
}

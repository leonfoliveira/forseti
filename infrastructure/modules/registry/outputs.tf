output "repository_urls" {
  description = "ECR repository URLs keyed by image: core, migration and autojudge."
  value       = { for key, repository in aws_ecr_repository.this : key => repository.repository_url }
}

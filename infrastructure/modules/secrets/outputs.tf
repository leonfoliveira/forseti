output "root_password_secret_arn" {
  description = "ARN of the Core root password secret."
  value       = aws_secretsmanager_secret.root_password.arn
  depends_on  = [aws_secretsmanager_secret_version.root_password]
}

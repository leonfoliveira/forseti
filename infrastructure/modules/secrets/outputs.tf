output "root_password_parameter_name" {
  description = "Name of the Core root password SSM parameter."
  value       = aws_ssm_parameter.root_password.name
}

output "root_password_parameter_arn" {
  description = "ARN of the Core root password SSM parameter."
  value       = aws_ssm_parameter.root_password.arn
}

output "grafana_admin_password_parameter_name" {
  description = "Name of the Grafana admin password SSM parameter."
  value       = aws_ssm_parameter.grafana_admin_password.name
}

output "grafana_admin_password_parameter_arn" {
  description = "ARN of the Grafana admin password SSM parameter."
  value       = aws_ssm_parameter.grafana_admin_password.arn
}

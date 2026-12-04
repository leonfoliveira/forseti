locals {
  prefix = "${var.environment}-${var.name}"
}

resource "random_password" "root" {
  length  = 32
  special = true
}

resource "aws_ssm_parameter" "root_password" {
  name        = "${local.prefix}-core-root-password"
  description = "Root password for the Core application."
  type        = "SecureString"
  value       = random_password.root.result

  tags = {
    Name = "${local.prefix}-core-root-password"
  }
}

resource "random_password" "grafana_admin" {
  length  = 32
  special = false
}

resource "aws_ssm_parameter" "grafana_admin_password" {
  name        = "${local.prefix}-grafana-admin-password"
  description = "Password of the Grafana admin user."
  type        = "SecureString"
  value       = random_password.grafana_admin.result

  tags = {
    Name = "${local.prefix}-grafana-admin-password"
  }
}

locals {
  prefix = "${var.environment}-${var.name}"
}

resource "random_password" "root" {
  length  = 32
  special = true
}

resource "aws_secretsmanager_secret" "root_password" {
  name        = "${local.prefix}-core-root-password"
  description = "Root password for the Core application."

  tags = {
    Name = "${local.prefix}-core-root-password"
  }
}

resource "aws_secretsmanager_secret_version" "root_password" {
  secret_id     = aws_secretsmanager_secret.root_password.id
  secret_string = random_password.root.result
}

resource "random_password" "grafana_admin" {
  length  = 32
  special = false
}

resource "aws_secretsmanager_secret" "grafana_admin_password" {
  name        = "${local.prefix}-grafana-admin-password"
  description = "Password of the Grafana admin user."

  tags = {
    Name = "${local.prefix}-grafana-admin-password"
  }
}

resource "aws_secretsmanager_secret_version" "grafana_admin_password" {
  secret_id     = aws_secretsmanager_secret.grafana_admin_password.id
  secret_string = random_password.grafana_admin.result
}

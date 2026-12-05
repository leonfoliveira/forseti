locals {
  identifier = "${var.app_name}-${var.environment}"

  password_special = "!#$%&*()-_=+[]{}<>:?"
}

resource "random_password" "root" {
  length           = 32
  special          = true
  override_special = local.password_special
}

resource "random_password" "db" {
  length           = 32
  special          = true
  override_special = local.password_special
}

resource "aws_ssm_parameter" "root_password" {
  name        = "${local.identifier}-root-password"
  description = "Root user password"
  type        = "SecureString"
  value       = random_password.root.result

  tags = {
    Name = "${local.identifier}-root-password"
  }
}

resource "aws_ssm_parameter" "db_password" {
  name        = "${local.identifier}-db-password"
  description = "Core database master password"
  type        = "SecureString"
  value       = random_password.db.result

  tags = {
    Name = "${local.identifier}-db-password"
  }
}

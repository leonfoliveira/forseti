locals {
  identifier = var.app_name
}

resource "aws_ecr_repository" "autojudge" {
  name         = "${local.identifier}-autojudge"
  force_delete = false
}

resource "aws_ecr_repository" "core" {
  name         = "${local.identifier}-core"
  force_delete = false
}

resource "aws_ecr_repository" "alloy" {
  name         = "${local.identifier}-alloy"
  force_delete = false
}

resource "aws_ecr_repository" "loki" {
  name         = "${local.identifier}-loki"
  force_delete = false
}

resource "aws_ecr_repository" "mimir" {
  name         = "${local.identifier}-mimir"
  force_delete = false
}

resource "aws_ecr_repository" "tempo" {
  name         = "${local.identifier}-tempo"
  force_delete = false
}

resource "aws_ecr_repository" "grafana" {
  name         = "${local.identifier}-grafana"
  force_delete = false
}

resource "aws_ecr_repository" "migration" {
  name         = "${local.identifier}-migration"
  force_delete = false
}

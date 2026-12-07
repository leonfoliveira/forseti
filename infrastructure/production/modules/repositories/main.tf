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

resource "aws_ecr_repository" "core_migration" {
  name         = "${local.identifier}-core-migration"
  force_delete = false
}

resource "aws_ecr_repository" "otel_lgtm" {
  name         = "${local.identifier}-otel-lgtm"
  force_delete = false
}

resource "aws_ecr_lifecycle_policy" "this" {
  for_each = {
    autojudge      = aws_ecr_repository.autojudge.name
    core           = aws_ecr_repository.core.name
    core_migration = aws_ecr_repository.core_migration.name
    otel_lgtm      = aws_ecr_repository.otel_lgtm.name
  }

  repository = each.value

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Expire untagged images"
        selection = {
          tagStatus   = "untagged"
          countType   = "sinceImagePushed"
          countUnit   = "days"
          countNumber = 1
        }
        action = { type = "expire" }
      },
      {
        rulePriority = 2
        description  = "Keep the two most recent releases"
        selection = {
          tagStatus      = "tagged"
          tagPatternList = ["*"]
          countType      = "imageCountMoreThan"
          countNumber    = 2
        }
        action = { type = "expire" }
      }
    ]
  })
}

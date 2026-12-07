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

# Keep ECR storage near the free tier: deploys (and rollbacks) rebuild and push their images
resource "aws_ecr_lifecycle_policy" "this" {
  for_each = {
    autojudge = aws_ecr_repository.autojudge.name
    core      = aws_ecr_repository.core.name
    alloy     = aws_ecr_repository.alloy.name
    loki      = aws_ecr_repository.loki.name
    mimir     = aws_ecr_repository.mimir.name
    tempo     = aws_ecr_repository.tempo.name
    grafana   = aws_ecr_repository.grafana.name
    migration = aws_ecr_repository.migration.name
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

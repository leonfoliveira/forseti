locals {
  prefix       = "${var.environment}-${var.name}"
  repositories = toset(["core", "migration", "autojudge", "loki", "mimir", "tempo", "alloy", "grafana"])
}

resource "aws_ecr_repository" "this" {
  for_each = local.repositories

  name                 = "${local.prefix}-${each.key}-repository"
  image_tag_mutability = var.image_tag_mutability

  image_scanning_configuration {
    scan_on_push = true
  }

  encryption_configuration {
    encryption_type = "AES256"
  }

  tags = {
    Name = "${local.prefix}-${each.key}-repository"
  }
}

resource "aws_ecr_lifecycle_policy" "this" {
  for_each = aws_ecr_repository.this

  repository = each.value.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the most recent untagged images."
      selection = {
        tagStatus   = "untagged"
        countType   = "imageCountMoreThan"
        countNumber = var.untagged_image_count
      }
      action = {
        type = "expire"
      }
      }, {
      rulePriority = 2
      description  = "Keep the most recent images."
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = var.image_count
      }
      action = {
        type = "expire"
      }
    }]
  })
}

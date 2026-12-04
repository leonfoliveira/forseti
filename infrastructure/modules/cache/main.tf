locals {
  prefix = "${var.environment}-${var.name}"
}

resource "aws_security_group" "this" {
  name        = "${local.prefix}-core-cache-sg"
  description = "Allow Redis connections from Core tasks."
  vpc_id      = var.vpc_id

  ingress {
    description     = "Redis from Core tasks."
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [var.core_sg_id]
  }

  tags = {
    Name = "${local.prefix}-core-cache-sg"
  }
}

resource "aws_elasticache_subnet_group" "this" {
  name       = "${local.prefix}-core-cache-subnet-group"
  subnet_ids = var.private_subnet_ids

  tags = {
    Name = "${local.prefix}-core-cache-subnet-group"
  }
}

resource "aws_elasticache_replication_group" "this" {
  replication_group_id = "${local.prefix}-core-cache"
  description          = "Redis cache for the Forseti core application."
  engine               = "redis"
  node_type            = var.node_type
  port                 = 6379
  num_cache_clusters   = var.num_cache_clusters

  automatic_failover_enabled = var.multi_az_enabled
  multi_az_enabled           = var.multi_az_enabled
  subnet_group_name          = aws_elasticache_subnet_group.this.name
  security_group_ids         = [aws_security_group.this.id]

  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  apply_immediately          = false
  auto_minor_version_upgrade = true

  tags = {
    Name = "${local.prefix}-core-cache"
  }
}

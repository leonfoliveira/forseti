locals {
  identifier = "${var.app_name}-${var.environment}-core-cache"
}

resource "aws_elasticache_subnet_group" "this" {
  name       = local.identifier
  subnet_ids = var.public_subnet_ids

  tags = {
    Name = "${local.identifier}-subnet-group"
  }
}

resource "aws_security_group" "this" {
  name        = local.identifier
  description = "Security group for ElastiCache"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [var.core_sg_id]
  }

  tags = {
    Name = "${local.identifier}-sg"
  }
}

resource "aws_elasticache_cluster" "this" {
  cluster_id           = local.identifier
  engine               = "redis"
  node_type            = "cache.t3.micro"
  num_cache_nodes      = 1
  parameter_group_name = "default.redis7"
  port                 = 6379

  subnet_group_name  = aws_elasticache_subnet_group.this.name
  security_group_ids = [aws_security_group.this.id]
  az_mode            = "single-az"

  tags = {
    Name = "${local.identifier}-cluster"
  }
}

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

resource "aws_elasticache_cluster" "this" {
  cluster_id           = local.identifier
  engine               = "redis"
  node_type            = "cache.t3.micro"
  num_cache_nodes      = 1
  parameter_group_name = "default.redis7"
  port                 = 6379

  subnet_group_name  = aws_elasticache_subnet_group.this.name
  security_group_ids = [var.core_cache_sg_id]
  az_mode            = "single-az"

  tags = {
    Name = "${local.identifier}-cluster"
  }
}

# ---
# DNS
# ---
resource "aws_route53_record" "this" {
  zone_id = var.hosted_zone_id
  name    = "cache.${var.domain_name}"
  type    = "CNAME"
  ttl     = 300
  records = [aws_elasticache_cluster.this.cache_nodes[0].address]
}

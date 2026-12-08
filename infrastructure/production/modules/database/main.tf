locals {
  identifier = "${var.app_name}-${var.environment}-core-db"
}

resource "aws_db_subnet_group" "core" {
  name       = "${local.identifier}-subnet-group"
  subnet_ids = var.public_subnet_ids

  tags = {
    Name = "${local.identifier}-subnet-group"
  }
}

resource "aws_db_instance" "core" {
  identifier        = local.identifier
  engine            = "postgres"
  engine_version    = "18.6"
  instance_class    = "db.t3.micro"
  allocated_storage = 20
  storage_type      = "gp3"
  port              = 5432

  db_name  = "forseti"
  username = "forseti"
  password = var.core_db_password

  multi_az                  = false
  db_subnet_group_name      = aws_db_subnet_group.core.name
  vpc_security_group_ids    = [var.core_db_sg_id]
  publicly_accessible       = false
  final_snapshot_identifier = "${local.identifier}-final"

  tags = {
    Name = local.identifier
  }
}

# ---
# DNS
# ---
resource "aws_route53_record" "core" {
  zone_id = var.hosted_zone_id
  name    = "db.${var.domain_name}"
  type    = "CNAME"
  ttl     = 300
  records = [aws_db_instance.core.address]
}

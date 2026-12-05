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

resource "aws_security_group" "core" {
  name        = "${local.identifier}-sg"
  description = "Security group for the database"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.core_sg_id]
  }

  tags = {
    Name = "${local.identifier}-sg"
  }
}

resource "aws_db_instance" "core" {
  identifier        = local.identifier
  engine            = "postgres"
  engine_version    = "18.7"
  instance_class    = "db.t3.micro"
  allocated_storage = 20
  storage_type      = "gp3"
  port              = 5432

  db_name  = "forseti"
  username = "forseti"
  password = var.db_password

  multi_az                  = false
  db_subnet_group_name      = aws_db_subnet_group.core.name
  vpc_security_group_ids    = [aws_security_group.core.id]
  publicly_accessible       = false
  final_snapshot_identifier = "${local.identifier}-final"

  tags = {
    Name = local.identifier
  }
}

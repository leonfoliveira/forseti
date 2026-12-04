locals {
  prefix = "${var.environment}-${var.name}"
}

resource "aws_security_group" "core" {
  name        = "${local.prefix}-core-db-sg"
  description = "Allow PostgreSQL connections from Core tasks."
  vpc_id      = var.vpc_id

  ingress {
    description     = "PostgreSQL from Core tasks."
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.core_sg_id]
  }

  tags = {
    Name = "${local.prefix}-core-db-sg"
  }
}

resource "aws_db_subnet_group" "core" {
  name       = "${local.prefix}-core-db-subnet-group"
  subnet_ids = var.private_subnet_ids

  tags = {
    Name = "${local.prefix}-core-db-subnet-group"
  }
}

resource "aws_db_instance" "core" {
  identifier                  = "${local.prefix}-core-db"
  engine                      = "postgres"
  instance_class              = var.instance_class
  db_name                     = "forseti"
  username                    = "forseti"
  manage_master_user_password = true
  port                        = 5432

  allocated_storage     = 20
  max_allocated_storage = 100
  storage_type          = "gp3"
  storage_encrypted     = true

  db_subnet_group_name   = aws_db_subnet_group.core.name
  vpc_security_group_ids = [aws_security_group.core.id]
  publicly_accessible    = false
  multi_az               = var.multi_az

  backup_retention_period    = var.backup_retention_period
  copy_tags_to_snapshot      = true
  deletion_protection        = var.deletion_protection
  skip_final_snapshot        = var.skip_final_snapshot
  final_snapshot_identifier  = var.skip_final_snapshot ? null : "${local.prefix}-core-db-final"
  auto_minor_version_upgrade = true
  apply_immediately          = false

  tags = {
    Name = "${local.prefix}-core-db"
  }
}

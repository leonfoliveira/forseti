locals {
  identifier = "${var.app_name}-${var.environment}"
}

resource "aws_security_group" "core_db" {
  name        = "${local.identifier}-core-db-sg"
  description = "Security group for the database"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.core.id]
  }

  tags = {
    Name = "${local.identifier}-core-db-sg"
  }
}

resource "aws_security_group" "core_cache" {
  name        = "${local.identifier}-core-cache-sg"
  description = "Security group for ElastiCache"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [aws_security_group.core.id]
  }

  tags = {
    Name = "${local.identifier}-core-cache-sg"
  }
}

resource "aws_security_group" "telemetry" {
  name        = "${local.identifier}-telemetry-sg"
  description = "Security group for the telemetry application"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 4318
    to_port         = 4318
    protocol        = "tcp"
    security_groups = [aws_security_group.core.id, aws_security_group.autojudge.id]
  }

  ingress {
    from_port       = 4040
    to_port         = 4040
    protocol        = "tcp"
    security_groups = [aws_security_group.core.id, aws_security_group.autojudge.id]
  }

  ingress {
    from_port   = 12347
    to_port     = 12347
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 3000
    to_port     = 3000
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.identifier}-telemetry-sg"
  }
}

resource "aws_security_group" "core" {
  name        = "${local.identifier}-core-sg"
  description = "Security group for the core application"
  vpc_id      = var.vpc_id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.identifier}-core-sg"
  }
}

resource "aws_security_group" "autojudge" {
  name        = "${local.identifier}-autojudge-sg"
  description = "Security group for the autojudge application"
  vpc_id      = var.vpc_id

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.identifier}-autojudge-sg"
  }
}


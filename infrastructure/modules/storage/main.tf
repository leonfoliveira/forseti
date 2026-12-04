locals {
  prefix = "${var.environment}-${var.name}"
}

resource "aws_s3_bucket" "core" {
  bucket = "${local.prefix}-core-bucket"

  tags = {
    Name = "${local.prefix}-core-bucket"
  }
}

resource "aws_s3_bucket_public_access_block" "core" {
  bucket                  = aws_s3_bucket.core.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "core" {
  bucket = aws_s3_bucket.core.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_cors_configuration" "core" {
  bucket = aws_s3_bucket.core.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT"]
    allowed_origins = var.allowed_origins
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

resource "aws_s3_bucket" "webapp" {
  bucket = "${local.prefix}-webapp-bucket"

  tags = {
    Name = "${local.prefix}-webapp-bucket"
  }
}

resource "aws_s3_bucket_public_access_block" "webapp" {
  bucket                  = aws_s3_bucket.webapp.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "webapp" {
  bucket = aws_s3_bucket.webapp.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket" "loki" {
  bucket = "${local.prefix}-loki-bucket"

  tags = {
    Name = "${local.prefix}-loki-bucket"
  }
}

resource "aws_s3_bucket_public_access_block" "loki" {
  bucket                  = aws_s3_bucket.loki.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "loki" {
  bucket = aws_s3_bucket.loki.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket" "tempo" {
  bucket = "${local.prefix}-tempo-bucket"

  tags = {
    Name = "${local.prefix}-tempo-bucket"
  }
}

resource "aws_s3_bucket_public_access_block" "tempo" {
  bucket                  = aws_s3_bucket.tempo.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "tempo" {
  bucket = aws_s3_bucket.tempo.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket" "mimir" {
  bucket = "${local.prefix}-mimir-bucket"

  tags = {
    Name = "${local.prefix}-mimir-bucket"
  }
}

resource "aws_s3_bucket_public_access_block" "mimir" {
  bucket                  = aws_s3_bucket.mimir.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "mimir" {
  bucket = aws_s3_bucket.mimir.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

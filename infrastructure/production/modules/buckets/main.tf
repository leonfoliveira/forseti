locals {
  identifier = "${var.app_name}-${var.environment}"
}

# -----------
# core-bucket
# -----------
resource "aws_s3_bucket" "core" {
  bucket = "${local.identifier}-core-bucket"

  tags = {
    Name = "${local.identifier}-core-bucket"
  }
}

resource "aws_s3_bucket_public_access_block" "core" {
  bucket = aws_s3_bucket.core.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_cors_configuration" "core" {
  bucket = aws_s3_bucket.core.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT"]
    allowed_origins = ["*"]
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "core" {
  bucket = aws_s3_bucket.core.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# -------------
# webapp-bucket
# -------------
resource "aws_s3_bucket" "webapp" {
  bucket = "${local.identifier}-webapp-bucket"

  tags = {
    Name = "${local.identifier}-webapp-bucket"
  }
}

resource "aws_s3_bucket_public_access_block" "webapp" {
  bucket = aws_s3_bucket.webapp.id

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

# ----------------
# telemetry-bucket
# ----------------
resource "aws_s3_bucket" "telemetry" {
  bucket = "${local.identifier}-telemetry-bucket"

  tags = {
    Name = "${local.identifier}-telemetry-bucket"
  }
}

resource "aws_s3_bucket_public_access_block" "telemetry" {
  bucket = aws_s3_bucket.telemetry.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "telemetry" {
  bucket = aws_s3_bucket.telemetry.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

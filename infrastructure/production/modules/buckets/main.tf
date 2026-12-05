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

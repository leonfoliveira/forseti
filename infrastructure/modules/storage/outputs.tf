output "bucket_names" {
  description = "S3 bucket names keyed by their logical purpose."
  value = {
    "core-bucket"   = aws_s3_bucket.core.bucket
    "webapp-bucket" = aws_s3_bucket.webapp.bucket
    "loki-bucket"   = aws_s3_bucket.loki.bucket
    "tempo-bucket"  = aws_s3_bucket.tempo.bucket
    "mimir-bucket"  = aws_s3_bucket.mimir.bucket
  }
}

output "bucket_arns" {
  description = "S3 bucket ARNs keyed by their logical purpose."
  value = {
    "core-bucket"   = aws_s3_bucket.core.arn
    "webapp-bucket" = aws_s3_bucket.webapp.arn
    "loki-bucket"   = aws_s3_bucket.loki.arn
    "tempo-bucket"  = aws_s3_bucket.tempo.arn
    "mimir-bucket"  = aws_s3_bucket.mimir.arn
  }
}

output "bucket_regional_domain_names" {
  description = "S3 bucket regional domain names keyed by their logical purpose."
  value = {
    "core-bucket"   = aws_s3_bucket.core.bucket_regional_domain_name
    "webapp-bucket" = aws_s3_bucket.webapp.bucket_regional_domain_name
    "loki-bucket"   = aws_s3_bucket.loki.bucket_regional_domain_name
    "tempo-bucket"  = aws_s3_bucket.tempo.bucket_regional_domain_name
    "mimir-bucket"  = aws_s3_bucket.mimir.bucket_regional_domain_name
  }
}

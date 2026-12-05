output "core_bucket_name" {
  value       = aws_s3_bucket.core.bucket
  description = "Name of the core bucket"
}

output "core_bucket_arn" {
  value       = aws_s3_bucket.core.arn
  description = "ARN of the core bucket"
}

output "webapp_bucket_id" {
  value       = aws_s3_bucket.webapp.id
  description = "ID of the webapp bucket"
}

output "webapp_bucket_arn" {
  value       = aws_s3_bucket.webapp.arn
  description = "ARN of the webapp bucket"
}

output "webapp_bucket_regional_domain_name" {
  value       = aws_s3_bucket.webapp.bucket_regional_domain_name
  description = "Regional domain name of the webapp bucket"
}

output "telemetry_bucket_name" {
  value       = aws_s3_bucket.telemetry.bucket
  description = "Name of the telemetry bucket"
}

output "telemetry_bucket_arn" {
  value       = aws_s3_bucket.telemetry.arn
  description = "ARN of the telemetry bucket"
}

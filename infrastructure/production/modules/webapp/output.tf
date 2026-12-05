output "webapp_cloudfront_domain_name" {
  value       = aws_cloudfront_distribution.webapp.domain_name
  description = "The domain name of the webapp CloudFront distribution"
}

output "webapp_cloudfront_distribution_id" {
  value       = aws_cloudfront_distribution.webapp.id
  description = "The ID of the webapp CloudFront distribution"
}

output "webapp_cloudfront_domain_name" {
  value       = aws_cloudfront_distribution.webapp.domain_name
  description = "The domain name of the webapp CloudFront distribution"
}

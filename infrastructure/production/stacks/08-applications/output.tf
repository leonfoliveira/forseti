output "core_endpoint" {
  value       = module.core.core_endpoint
  description = "The public endpoint of the core application"
}

output "webapp_endpoint" {
  value       = module.webapp.webapp_endpoint
  description = "The public endpoint of the webapp"
}

output "webapp_domain_name" {
  value       = module.webapp.webapp_domain_name
  description = "The domain name of the webapp CloudFront distribution"
}

output "webapp_cloudfront_distribution_id" {
  value       = module.webapp.webapp_cloudfront_distribution_id
  description = "The ID of the webapp CloudFront distribution"
}

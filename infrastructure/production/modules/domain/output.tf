output "hosted_zone_id" {
  value       = data.aws_route53_zone.this.zone_id
  description = "The ID of the Route 53 public hosted zone"
}

output "certificate_arn" {
  value       = aws_acm_certificate_validation.this.certificate_arn
  description = "The ARN of the validated wildcard ACM certificate, in us-east-1"
}

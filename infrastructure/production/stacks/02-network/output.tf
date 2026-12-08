output "vpc_id" {
  value       = module.network.vpc_id
  description = "The ID of the VPC"
}

output "public_subnet_ids" {
  value       = module.network.public_subnet_ids
  description = "The IDs of the public subnets"
}

output "hosted_zone_id" {
  value       = module.domain.hosted_zone_id
  description = "The ID of the Route 53 public hosted zone"
}

output "certificate_arn" {
  value       = module.domain.certificate_arn
  description = "The ARN of the validated wildcard ACM certificate, in us-east-1"
}

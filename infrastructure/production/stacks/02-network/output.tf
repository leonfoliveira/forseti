output "vpc_id" {
  value       = module.network.vpc_id
  description = "The ID of the VPC"
}

output "public_subnet_ids" {
  value       = module.network.public_subnet_ids
  description = "The IDs of the public subnets"
}

output "core_cache_endpoint" {
  value       = aws_elasticache_cluster.this.cache_nodes[0].address
  description = "The endpoint of the cache node"
}

output "core_cache_port" {
  value       = aws_elasticache_cluster.this.port
  description = "The port of the cache cluster"
}

output "core_cache_domain" {
  value       = aws_route53_record.this.fqdn
  description = "The custom DNS name of the cache node"
}

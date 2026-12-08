locals {
  app_name    = "forseti"
  environment = "production"
}

module "buckets" {
  source = "../../modules/buckets"

  app_name    = local.app_name
  environment = local.environment
  aws_region  = var.aws_region
}

module "database" {
  source = "../../modules/database"

  app_name          = local.app_name
  environment       = local.environment
  vpc_id            = var.vpc_id
  public_subnet_ids = var.public_subnet_ids
  core_db_sg_id     = var.core_db_sg_id
  core_sg_id        = var.core_sg_id
  core_db_password  = var.core_db_password
  domain_name       = var.domain_name
  hosted_zone_id    = var.hosted_zone_id
}

module "cache" {
  source = "../../modules/cache"

  app_name          = local.app_name
  environment       = local.environment
  vpc_id            = var.vpc_id
  public_subnet_ids = var.public_subnet_ids
  core_cache_sg_id  = var.core_cache_sg_id
  core_sg_id        = var.core_sg_id
  domain_name       = var.domain_name
  hosted_zone_id    = var.hosted_zone_id
}

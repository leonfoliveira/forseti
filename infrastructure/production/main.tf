locals {
  app_name    = "forseti"
  environment = "production"
}

module "network" {
  source = "./modules/network"

  app_name    = local.app_name
  environment = local.environment
  aws_region  = var.aws_region
}

module "repositories" {
  source = "./modules/repositories"

  app_name = local.app_name
}

module "buckets" {
  source = "./modules/buckets"

  app_name    = local.app_name
  environment = local.environment
  aws_region  = var.aws_region
}

module "queues" {
  source = "./modules/queues"

  app_name    = local.app_name
  environment = local.environment
}

module "secrets" {
  source = "./modules/secrets"

  app_name    = local.app_name
  environment = local.environment
}

module "database" {
  source = "./modules/database"

  app_name          = local.app_name
  environment       = local.environment
  vpc_id            = module.network.vpc_id
  public_subnet_ids = module.network.public_subnet_ids
  core_sg_id        = module.core.core_sg_id
  db_password       = module.secrets.db_password
}

module "cache" {
  source = "./modules/cache"

  app_name          = local.app_name
  environment       = local.environment
  vpc_id            = module.network.vpc_id
  public_subnet_ids = module.network.public_subnet_ids
  core_sg_id        = module.core.core_sg_id
}

module "telemetry" {
  source = "./modules/telemetry"

  app_name                    = local.app_name
  app_version                 = var.app_version
  environment                 = local.environment
  aws_region                  = var.aws_region
  vpc_id                      = module.network.vpc_id
  public_subnet_ids           = module.network.public_subnet_ids
  telemetry_bucket_name       = module.buckets.telemetry_bucket_name
  telemetry_bucket_arn        = module.buckets.telemetry_bucket_arn
  alloy_image                 = module.repositories.alloy_repository_url
  loki_image                  = module.repositories.loki_repository_url
  mimir_image                 = module.repositories.mimir_repository_url
  tempo_image                 = module.repositories.tempo_repository_url
  grafana_image               = module.repositories.grafana_repository_url
  core_sg_id                  = module.core.core_sg_id
  autojudge_sg_id             = module.autojudge.autojudge_sg_id
  root_password_parameter_arn = module.secrets.root_password_parameter_arn
}

module "core" {
  source = "./modules/core"

  app_name                    = local.app_name
  app_version                 = var.app_version
  environment                 = local.environment
  aws_region                  = var.aws_region
  vpc_id                      = module.network.vpc_id
  public_subnet_ids           = module.network.public_subnet_ids
  core_image                  = module.repositories.core_repository_url
  core_migration_image        = module.repositories.migration_repository_url
  core_bucket_name            = module.buckets.core_bucket_name
  core_bucket_arn             = module.buckets.core_bucket_arn
  core_db_endpoint            = module.database.core_db_endpoint
  core_db_port                = module.database.core_db_port
  core_db_name                = module.database.core_db_name
  core_db_username            = module.database.core_db_username
  core_db_password_arn        = module.secrets.db_password_parameter_arn
  core_cache_endpoint         = module.cache.core_cache_endpoint
  core_cache_port             = module.cache.core_cache_port
  submission_queue_url        = module.queues.submission_queue_url
  submission_queue_arn        = module.queues.submission_queue_arn
  submission_failed_queue_url = module.queues.submission_failed_queue_url
  submission_failed_queue_arn = module.queues.submission_failed_queue_arn
  submission_judged_queue_url = module.queues.submission_judged_queue_url
  submission_judged_queue_arn = module.queues.submission_judged_queue_arn
  auto_freeze_queue_url       = module.queues.auto_freeze_queue_url
  auto_freeze_queue_arn       = module.queues.auto_freeze_queue_arn
  alloy_endpoint              = module.telemetry.alloy_endpoint
  root_password_parameter_arn = module.secrets.root_password_parameter_arn
  root_password_parameter     = module.secrets.root_password_parameter_name
}

module "autojudge" {
  source = "./modules/autojudge"

  app_name                    = local.app_name
  app_version                 = var.app_version
  environment                 = local.environment
  aws_region                  = var.aws_region
  vpc_id                      = module.network.vpc_id
  public_subnet_ids           = module.network.public_subnet_ids
  autojudge_ami_id            = var.autojudge_ami_id
  autojudge_image             = module.repositories.autojudge_repository_url
  core_bucket_name            = module.buckets.core_bucket_name
  core_bucket_arn             = module.buckets.core_bucket_arn
  submission_queue_url        = module.queues.submission_queue_url
  submission_queue_arn        = module.queues.submission_queue_arn
  submission_judged_queue_url = module.queues.submission_judged_queue_url
  submission_judged_queue_arn = module.queues.submission_judged_queue_arn
  alloy_endpoint              = module.telemetry.alloy_endpoint
}

module "webapp" {
  source = "./modules/webapp"

  app_name                           = local.app_name
  environment                        = local.environment
  webapp_bucket_id                   = module.buckets.webapp_bucket_id
  webapp_bucket_arn                  = module.buckets.webapp_bucket_arn
  webapp_bucket_regional_domain_name = module.buckets.webapp_bucket_regional_domain_name
  core_origin_domain                 = module.core.core_domain_name
  faro_origin_domain                 = module.telemetry.faro_domain_name
}

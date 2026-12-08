locals {
  app_name    = "forseti"
  environment = "production"
}

module "core" {
  source = "../../modules/core"

  app_name                    = local.app_name
  app_version                 = var.app_version
  environment                 = local.environment
  aws_region                  = var.aws_region
  vpc_id                      = var.vpc_id
  public_subnet_ids           = var.public_subnet_ids
  core_sg_id                  = var.core_sg_id
  core_image                  = var.core_image
  core_migration_image        = var.core_migration_image
  core_bucket_name            = var.core_bucket_name
  core_bucket_arn             = var.core_bucket_arn
  core_db_endpoint            = var.core_db_endpoint
  core_db_port                = var.core_db_port
  core_db_name                = var.core_db_name
  core_db_username            = var.core_db_username
  core_db_password_arn        = var.core_db_password_arn
  core_cache_endpoint         = var.core_cache_endpoint
  core_cache_port             = var.core_cache_port
  submission_queue_url        = var.submission_queue_url
  submission_queue_arn        = var.submission_queue_arn
  submission_failed_queue_url = var.submission_failed_queue_url
  submission_failed_queue_arn = var.submission_failed_queue_arn
  submission_judged_queue_url = var.submission_judged_queue_url
  submission_judged_queue_arn = var.submission_judged_queue_arn
  auto_freeze_queue_url       = var.auto_freeze_queue_url
  auto_freeze_queue_arn       = var.auto_freeze_queue_arn
  otel_endpoint               = var.otel_endpoint
  root_password_parameter     = var.root_password_parameter
  root_password_parameter_arn = var.root_password_parameter_arn
  domain_name                 = var.domain_name
  hosted_zone_id              = var.hosted_zone_id
  certificate_arn             = var.certificate_arn
}

module "autojudge" {
  source = "../../modules/autojudge"

  app_name                    = local.app_name
  app_version                 = var.app_version
  environment                 = local.environment
  aws_region                  = var.aws_region
  vpc_id                      = var.vpc_id
  public_subnet_ids           = var.public_subnet_ids
  autojudge_sg_id             = var.autojudge_sg_id
  autojudge_ami_id            = var.autojudge_ami_id
  autojudge_image             = var.autojudge_image
  core_bucket_name            = var.core_bucket_name
  core_bucket_arn             = var.core_bucket_arn
  submission_queue_url        = var.submission_queue_url
  submission_queue_arn        = var.submission_queue_arn
  submission_judged_queue_url = var.submission_judged_queue_url
  submission_judged_queue_arn = var.submission_judged_queue_arn
  otel_endpoint               = var.otel_endpoint
}

module "webapp" {
  source = "../../modules/webapp"

  app_name                           = local.app_name
  environment                        = local.environment
  webapp_bucket_id                   = var.webapp_bucket_id
  webapp_bucket_arn                  = var.webapp_bucket_arn
  webapp_bucket_regional_domain_name = var.webapp_bucket_regional_domain_name
  domain_name                        = var.domain_name
  hosted_zone_id                     = var.hosted_zone_id
  certificate_arn                    = var.certificate_arn
}

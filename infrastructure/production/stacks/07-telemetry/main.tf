locals {
  app_name    = "forseti"
  environment = "production"
}

module "telemetry" {
  source = "../../modules/telemetry"

  app_name                    = local.app_name
  app_version                 = var.app_version
  environment                 = local.environment
  aws_region                  = var.aws_region
  vpc_id                      = var.vpc_id
  public_subnet_ids           = var.public_subnet_ids
  otel_lgtm_image             = var.otel_lgtm_image
  telemetry_sg_id             = var.telemetry_sg_id
  root_password_parameter_arn = var.root_password_parameter_arn
  telemetry_bucket_name       = var.telemetry_bucket_name
  telemetry_bucket_arn        = var.telemetry_bucket_arn
  domain_name                 = var.domain_name
  hosted_zone_id              = var.hosted_zone_id
  certificate_arn             = var.certificate_arn
}

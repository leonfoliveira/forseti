locals {
  app_name    = "forseti"
  environment = "production"
}

module "network" {
  source = "../../modules/network"

  app_name    = local.app_name
  environment = local.environment
  aws_region  = var.aws_region
}

module "domain" {
  source = "../../modules/domain"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  app_name    = local.app_name
  environment = local.environment
  domain_name = var.domain_name
}

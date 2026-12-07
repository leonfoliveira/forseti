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

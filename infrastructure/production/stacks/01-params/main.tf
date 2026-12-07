locals {
  app_name    = "forseti"
  environment = "production"
}

module "secrets" {
  source = "../../modules/secrets"

  app_name    = local.app_name
  environment = local.environment
}

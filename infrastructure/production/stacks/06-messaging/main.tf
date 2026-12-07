locals {
  app_name    = "forseti"
  environment = "production"
}

module "queues" {
  source = "../../modules/queues"

  app_name    = local.app_name
  environment = local.environment
}

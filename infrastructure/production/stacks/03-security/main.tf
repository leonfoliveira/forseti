locals {
  app_name    = "forseti"
  environment = "production"
}

module "security_groups" {
  source = "../../../modules/security-groups"

  app_name    = local.app_name
  environment = local.environment
  vpc_id      = var.vpc_id
}

locals {
  app_name = "forseti"
}

module "repositories" {
  source = "../../modules/repositories"

  app_name = local.app_name
}

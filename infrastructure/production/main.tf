provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project     = "forseti"
      Environment = "production"
      ManagedBy   = "terraform"
    }
  }
}

locals {
  allowed_origins = distinct(concat(["https://${module.webapp.cloudfront_domain_name}"], var.core_allowed_origins))
}

module "network" {
  source = "../modules/network"

  environment          = "production"
  name                 = "forseti"
  vpc_cidr             = "10.0.0.0/16"
  public_subnet_cidrs  = ["10.0.0.0/24", "10.0.2.0/24"]
  private_subnet_cidrs = ["10.0.1.0/24", "10.0.3.0/24"]
}

module "registry" {
  source = "../modules/registry"

  environment          = "production"
  name                 = "forseti"
  image_tag_mutability = "IMMUTABLE"
}

module "storage" {
  source = "../modules/storage"

  environment     = "production"
  name            = "forseti"
  allowed_origins = local.allowed_origins
}

module "webapp" {
  source = "../modules/webapp"

  environment                 = "production"
  name                        = "forseti"
  bucket_name                 = module.storage.bucket_names["webapp-bucket"]
  bucket_arn                  = module.storage.bucket_arns["webapp-bucket"]
  bucket_regional_domain_name = module.storage.bucket_regional_domain_names["webapp-bucket"]
}

module "database" {
  source = "../modules/database"

  environment             = "production"
  name                    = "forseti"
  vpc_id                  = module.network.vpc_id
  private_subnet_ids      = module.network.private_subnet_ids
  core_sg_id              = module.core.security_group_id
  instance_class          = "db.t4g.micro"
  multi_az                = false
  backup_retention_period = 1
  deletion_protection     = true
  skip_final_snapshot     = false
}

module "cache" {
  source = "../modules/cache"

  environment        = "production"
  name               = "forseti"
  vpc_id             = module.network.vpc_id
  private_subnet_ids = module.network.private_subnet_ids
  core_sg_id         = module.core.security_group_id
  node_type          = "cache.t4g.micro"
  num_cache_clusters = 1
  multi_az_enabled   = false
}

module "queues" {
  source = "../modules/queues"

  environment = "production"
  name        = "forseti"
}

module "secrets" {
  source = "../modules/secrets"

  environment = "production"
  name        = "forseti"
}

module "core" {
  source = "../modules/core"

  environment                  = "production"
  name                         = "forseti"
  region                       = var.region
  image                        = var.core_image
  migration_image              = var.core_migration_image
  vpc_id                       = module.network.vpc_id
  public_subnet_ids            = module.network.public_subnet_ids
  db_endpoint                  = module.database.endpoint
  db_port                      = module.database.port
  db_name                      = module.database.database_name
  db_user                      = module.database.username
  db_password_parameter_arn    = module.database.password_parameter_arn
  redis_endpoint               = module.cache.endpoint
  redis_port                   = module.cache.port
  bucket_name                  = module.storage.bucket_names["core-bucket"]
  queue_urls                   = module.queues.queue_urls
  queue_arns                   = module.queues.queue_arns
  root_password_parameter_name = module.secrets.root_password_parameter_name
  root_password_parameter_arn  = module.secrets.root_password_parameter_arn
  allowed_origins              = local.allowed_origins
  desired_count                = var.core_desired_count
  release_version              = var.release_version
  otlp_endpoint                = module.telemetry.otlp_endpoint
}

module "autojudge" {
  source = "../modules/autojudge"

  environment                 = "production"
  name                        = "forseti"
  region                      = var.region
  image                       = var.autojudge_image
  ami_id                      = var.autojudge_ami_id
  sandbox_version             = var.autojudge_sandbox_version
  vpc_id                      = module.network.vpc_id
  subnet_ids                  = module.network.public_subnet_ids
  bucket_name                 = module.storage.bucket_names["core-bucket"]
  queue_names                 = module.queues.queue_names
  queue_urls                  = module.queues.queue_urls
  queue_arns                  = module.queues.queue_arns
  workers                     = var.autojudge_workers
  min_count                   = var.autojudge_min_count
  max_count                   = var.autojudge_max_count
  desired_messages_by_replica = var.autojudge_desired_messages_by_replica
  otlp_endpoint               = module.telemetry.otlp_endpoint
}

module "telemetry" {
  source = "../modules/telemetry"

  environment = "production"
  name        = "forseti"
  region      = var.region
  vpc_id      = module.network.vpc_id
  subnet_id   = module.network.public_subnet_ids[0]
  private_ip  = cidrhost(module.network.static_ip_cidr, 4)
  images      = var.telemetry_images
  bucket_names = {
    loki  = module.storage.bucket_names["loki-bucket"]
    mimir = module.storage.bucket_names["mimir-bucket"]
    tempo = module.storage.bucket_names["tempo-bucket"]
  }
  otlp_client_security_group_ids       = [module.core.security_group_id, module.autojudge.security_group_id]
  faro_allowed_origins                 = local.allowed_origins
  grafana_admin_password_parameter_arn = module.secrets.grafana_admin_password_parameter_arn
  load_balancer_listener_arn           = module.core.load_balancer_listener_arn
  load_balancer_security_group_id      = module.core.load_balancer_security_group_id
  load_balancer_dns_name               = module.core.load_balancer_dns_name
  retention_days                       = var.telemetry_retention_days
}

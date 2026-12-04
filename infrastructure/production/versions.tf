terraform {
  required_version = ">= 1.10"

  # Partial configuration: supply bucket and region with -backend-config.
  backend "s3" {
    key          = "production/terraform.tfstate"
    encrypt      = true
    use_lockfile = true
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

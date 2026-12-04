packer {
  required_version = ">= 1.10"

  required_plugins {
    amazon = {
      source  = "github.com/hashicorp/amazon"
      version = "~> 1.3"
    }
  }
}

variable "region" {
  description = "AWS region where the AMI is built."
  type        = string
}

variable "environment" {
  description = "Environment that uses the AMI."
  type        = string
}

variable "sandbox_version" {
  description = "Tag applied to every forseti-sb language image."
  type        = string
}

variable "source_ami" {
  description = "x86_64 ECS-optimized Amazon Linux 2023 AMI to start from."
  type        = string
}

variable "subnet_id" {
  description = "Public subnet for the temporary build instance."
  type        = string
}

variable "instance_type" {
  description = "Instance type of the temporary build instance; keep it in sync with the Autojudge hosts."
  type        = string
  default     = "m7i-flex.large"
}

variable "manifest_path" {
  description = "Path of the manifest that records the built AMI ID."
  type        = string
  default     = "manifest.json"
}

locals {
  name      = "${var.environment}-forseti-autojudge-host"
  timestamp = formatdate("YYYYMMDDhhmmss", timestamp())
  tags = {
    Name           = local.name
    Project        = "forseti"
    Environment    = var.environment
    ManagedBy      = "packer"
    SandboxVersion = var.sandbox_version
  }
}

source "amazon-ebs" "autojudge" {
  region        = var.region
  source_ami    = var.source_ami
  instance_type = var.instance_type
  ami_name      = "${local.name}-${var.sandbox_version}-${local.timestamp}"
  imds_support  = "v2.0"

  subnet_id                                 = var.subnet_id
  associate_public_ip_address               = true
  temporary_security_group_source_public_ip = true
  ssh_username                              = "ec2-user"

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  launch_block_device_mappings {
    device_name           = "/dev/xvda"
    volume_size           = 30
    volume_type           = "gp3"
    delete_on_termination = true
  }

  tags          = local.tags
  snapshot_tags = local.tags
  run_tags      = merge(local.tags, { Name = "${local.name}-packer" })
}

build {
  sources = ["source.amazon-ebs.autojudge"]

  provisioner "shell" {
    inline = ["mkdir -p /tmp/sandboxes"]
  }

  provisioner "file" {
    source      = "${path.root}/../../applications/autojudge/sandboxes/"
    destination = "/tmp/sandboxes"
  }

  provisioner "shell" {
    environment_vars = ["SANDBOX_VERSION=${var.sandbox_version}"]
    inline = [
      "set -eu",
      "sudo systemctl start docker",
      "cd /tmp/sandboxes && sudo bash build.sh",
      "for language in base cpp17 java21 node22 python312; do sudo docker tag \"forseti-sb-$language:latest\" \"forseti-sb-$language:$SANDBOX_VERSION\"; done",
      "for language in cpp17 java21 node22 python312; do sudo docker image inspect \"forseti-sb-$language:$SANDBOX_VERSION\" >/dev/null; done",
      "sudo docker builder prune -af",
      "sudo systemctl stop ecs || true",
      "sudo rm -rf /var/lib/ecs/data/* /tmp/sandboxes",
    ]
  }

  post-processor "manifest" {
    output     = var.manifest_path
    strip_path = true
  }
}

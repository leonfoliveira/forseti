packer {
  required_plugins {
    amazon = {
      version = ">= 1.3.0"
      source  = "github.com/hashicorp/amazon"
    }
  }
}

locals {
  app_name    = "forseti"
}

variable "app_version" {
  description = "The application version used to tag the sandbox images"
  type        = string
}

variable "aws_region" {
  description = "The AWS region where the AMI is built"
  type        = string
  default     = "us-east-2"
}

source "amazon-ebs" "autojudge" {
  ami_name      = "${local.app_name}-autojudge-${var.app_version}-{{timestamp}}"
  instance_type = "t3.small"
  region        = var.aws_region
  ssh_username  = "ec2-user"

  source_ami_filter {
    filters = {
      name                = "al2023-ami-ecs-hvm-*-kernel-6.1-x86_64"
      root-device-type    = "ebs"
      virtualization-type = "hvm"
    }
    most_recent = true
    owners      = ["amazon"]
  }

  launch_block_device_mappings {
    device_name           = "/dev/xvda"
    volume_size           = 30
    volume_type           = "gp3"
    delete_on_termination = true
  }

  tags = {
    Name        = "${local.app_name}-autojudge-${var.app_version}"
    Project     = local.app_name
    Application = "autojudge"
    Version     = var.app_version
  }
}

build {
  name    = "build-autojudge-ami"
  sources = ["source.amazon-ebs.autojudge"]

  provisioner "shell" {
    inline = ["mkdir -p /tmp/sandboxes"]
  }

  provisioner "file" {
    source      = "${path.root}/../../../applications/autojudge/sandboxes/"
    destination = "/tmp/sandboxes"
  }

  provisioner "shell" {
    environment_vars = ["VERSION=${var.app_version}"]
    inline = [
      "set -e",
      "sudo systemctl start docker",
      "cd /tmp/sandboxes",
      "chmod +x build.sh",
      "sudo --preserve-env=VERSION ./build.sh",
      "for language in c17 cpp17 java21 kotlin2 node22 python312; do sudo docker image inspect forseti-sb-$language:$VERSION > /dev/null; done",
      "rm -rf /tmp/sandboxes",
    ]
  }

  # Started at boot by the launch template's user data, with its configuration.
  provisioner "shell" {
    inline = ["sudo dnf install -y amazon-cloudwatch-agent"]
  }

  provisioner "shell" {
    inline = [
      "sudo systemctl stop ecs || true",
      "sudo rm -rf /var/lib/ecs/data/* /var/log/ecs/*",
    ]
  }

  post-processor "manifest" {
    output = "manifest.json"
  }
}

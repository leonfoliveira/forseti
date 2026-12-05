locals {
  identifier = "${var.app_name}-${var.environment}-telemetry"
}

data "aws_ssm_parameter" "ami" {
  name = "/aws/service/ecs/optimized-ami/amazon-linux-2023/recommended/image_id"
}

# ----------------------------------------
# IAM roles and policies for EC2 instances
# ----------------------------------------
resource "aws_iam_role" "instance" {
  name = "${local.identifier}-instance-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })

  tags = {
    Name = "${local.identifier}-instance-role"
  }
}

resource "aws_iam_role_policy_attachment" "instance" {
  role       = aws_iam_role.instance.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonEC2ContainerServiceforEC2Role"
}

resource "aws_iam_instance_profile" "instance" {
  name = "${local.identifier}-instance-profile"
  role = aws_iam_role.instance.name
}

# ------------------------------------
# IAM roles and policies for ECS tasks
# ------------------------------------
resource "aws_iam_role" "task" {
  name = "${local.identifier}-task-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action    = "sts:AssumeRole"
        Effect    = "Allow"
        Principal = { Service = "ecs-tasks.amazonaws.com" }
      }
    ]
  })

  tags = {
    Name = "${local.identifier}-task-role"
  }
}

resource "aws_iam_role_policy" "task" {
  name = "${local.identifier}-task-policy"
  role = aws_iam_role.task.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
        Effect   = "Allow"
        Resource = "${var.telemetry_bucket_arn}/*"
      },
      {
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Effect   = "Allow"
        Resource = var.telemetry_bucket_arn
      }
    ]
  })
}

# ---------------------------------------------
# IAM roles and policies for ECS task execution
# ---------------------------------------------
resource "aws_iam_role" "execution" {
  name = "${local.identifier}-execution-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action    = "sts:AssumeRole"
        Effect    = "Allow"
        Principal = { Service = "ecs-tasks.amazonaws.com" }
      }
    ]
  })

  tags = {
    Name = "${local.identifier}-execution-role"
  }
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "execution" {
  name = "${local.identifier}-execution-policy"
  role = aws_iam_role.execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action   = "ssm:GetParameters"
        Effect   = "Allow"
        Resource = var.root_password_parameter_arn
      }
    ]
  })
}

# -----------------------------------------
# Security group for the telemetry instance
# -----------------------------------------
resource "aws_security_group" "telemetry" {
  name        = "${local.identifier}-sg"
  description = "Security group for the telemetry application"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 4318
    to_port         = 4318
    protocol        = "tcp"
    security_groups = [var.core_sg_id, var.autojudge_sg_id]
  }

  ingress {
    from_port   = 12347
    to_port     = 12347
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 3000
    to_port     = 3000
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.identifier}-sg"
  }
}

# -----------------------
# Telemetry ECS resources
# -----------------------
resource "aws_ecs_cluster" "telemetry" {
  name = "${local.identifier}-cluster"

  tags = {
    Name = "${local.identifier}-cluster"
  }
}

resource "aws_instance" "telemetry" {
  ami                    = data.aws_ssm_parameter.ami.value
  instance_type          = "t3.small"
  iam_instance_profile   = aws_iam_instance_profile.instance.name
  vpc_security_group_ids = [aws_security_group.telemetry.id]
  subnet_id              = var.public_subnet_ids[0]

  user_data = <<-EOF
              #!/bin/bash
              echo "ECS_CLUSTER=${aws_ecs_cluster.telemetry.name}" >> /etc/ecs/ecs.config
              EOF

  tags = {
    Name = "${local.identifier}-instance"
  }
}

resource "aws_eip" "telemetry" {
  instance = aws_instance.telemetry.id
  domain   = "vpc"

  tags = {
    Name = "${local.identifier}-eip"
  }
}

resource "aws_ecs_task_definition" "telemetry" {
  family                   = "${local.identifier}-task"
  requires_compatibilities = ["EC2"]
  network_mode             = "bridge"
  memory                   = "1536"
  task_role_arn            = aws_iam_role.task.arn
  execution_role_arn       = aws_iam_role.execution.arn

  container_definitions = jsonencode([
    {
      name  = "loki"
      image = "${var.loki_image}:${var.app_version}"
      environment = [
        { name = "AWS_REGION", value = var.aws_region },
        { name = "TELEMETRY_BUCKET", value = var.telemetry_bucket_name },
      ]
      healthCheck = {
        command     = ["CMD", "/busybox", "wget", "-q", "--spider", "http://localhost:3100/ready"]
        interval    = 15
        timeout     = 5
        retries     = 5
        startPeriod = 30
      }
    },
    {
      name  = "mimir"
      image = "${var.mimir_image}:${var.app_version}"
      environment = [
        { name = "AWS_REGION", value = var.aws_region },
        { name = "TELEMETRY_BUCKET", value = var.telemetry_bucket_name },
      ]
      healthCheck = {
        command     = ["CMD", "/busybox", "wget", "-q", "--spider", "http://localhost:9009/ready"]
        interval    = 15
        timeout     = 5
        retries     = 5
        startPeriod = 30
      }
    },
    {
      name  = "tempo"
      image = "${var.tempo_image}:${var.app_version}"
      environment = [
        { name = "AWS_REGION", value = var.aws_region },
        { name = "TELEMETRY_BUCKET", value = var.telemetry_bucket_name },
      ]
      healthCheck = {
        command     = ["CMD", "/busybox", "wget", "-q", "--spider", "http://localhost:3200/ready"]
        interval    = 15
        timeout     = 5
        retries     = 5
        startPeriod = 30
      }
    },
    {
      name  = "alloy"
      image = "${var.alloy_image}:${var.app_version}"
      links = ["loki", "mimir", "tempo"]
      dependsOn = [
        { containerName = "loki", condition = "HEALTHY" },
        { containerName = "mimir", condition = "HEALTHY" },
        { containerName = "tempo", condition = "HEALTHY" },
      ]
      healthCheck = {
        command     = ["CMD", "/busybox", "wget", "-q", "--spider", "http://localhost:12345/-/ready"]
        interval    = 15
        timeout     = 5
        retries     = 5
        startPeriod = 30
      }
      portMappings = [
        { containerPort = 4318, hostPort = 4318 },
        { containerPort = 12347, hostPort = 12347 },
      ]
    },
    {
      name  = "grafana"
      image = "${var.grafana_image}:${var.app_version}"
      links = ["loki", "mimir", "tempo"]
      dependsOn = [
        { containerName = "loki", condition = "HEALTHY" },
        { containerName = "mimir", condition = "HEALTHY" },
        { containerName = "tempo", condition = "HEALTHY" },
      ]
      healthCheck = {
        command     = ["CMD", "curl", "-f", "http://localhost:3000/api/health"]
        interval    = 15
        timeout     = 5
        retries     = 5
        startPeriod = 30
      }
      environment = [
        { name = "GF_SECURITY_ADMIN_USER", value = "root" },
      ]
      secrets = [
        { name = "GF_SECURITY_ADMIN_PASSWORD", valueFrom = var.root_password_parameter_arn }
      ]
      portMappings = [
        { containerPort = 3000, hostPort = 3000 },
      ]
    }
  ])

  tags = {
    Name = "${local.identifier}-task"
  }
}

resource "aws_ecs_service" "telemetry" {
  name            = "${local.identifier}-service"
  cluster         = aws_ecs_cluster.telemetry.id
  task_definition = aws_ecs_task_definition.telemetry.arn

  desired_count = 1
  launch_type   = "EC2"

  deployment_minimum_healthy_percent = 0
  deployment_maximum_percent         = 100

  tags = {
    Name = "${local.identifier}-service"
  }
}

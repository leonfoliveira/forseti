locals {
  identifier = "${var.app_name}-${var.environment}-autojudge"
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
        Action   = ["s3:GetObject", "s3:PutObject"]
        Effect   = "Allow"
        Resource = "${var.core_bucket_arn}/*"
      },
      {
        Action   = ["s3:ListBucket"]
        Effect   = "Allow"
        Resource = var.core_bucket_arn
      },
      {
        Action   = ["sqs:SendMessage"]
        Effect   = "Allow"
        Resource = var.submission_judged_queue_arn
      },
      {
        Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes", "sqs:GetQueueUrl"]
        Effect   = "Allow"
        Resource = var.submission_queue_arn
      }
    ]
  })
}

# ---------------
# CloudWatch logs
# ---------------
resource "aws_cloudwatch_log_group" "autojudge" {
  name              = "/ecs/${local.identifier}"
  retention_in_days = 7

  tags = {
    Name = "/ecs/${local.identifier}"
  }
}

# -----------------------
# AutoJudge ECS resources
# -----------------------
resource "aws_ecs_cluster" "autojudge" {
  name = "${local.identifier}-cluster"

  tags = {
    Name = "${local.identifier}-cluster"
  }
}

resource "aws_instance" "autojudge" {
  ami                    = var.autojudge_ami_id
  instance_type          = "t3.micro"
  iam_instance_profile   = aws_iam_instance_profile.instance.name
  vpc_security_group_ids = [var.autojudge_sg_id]
  subnet_id              = var.public_subnet_ids[0]

  user_data = <<-EOF
              #!/bin/bash
              echo "ECS_CLUSTER=${aws_ecs_cluster.autojudge.name}" >> /etc/ecs/ecs.config
              EOF

  tags = {
    Name = "${local.identifier}-instance"
  }
}

resource "aws_ecs_task_definition" "autojudge" {
  family                   = "${local.identifier}-task"
  requires_compatibilities = ["EC2"]
  network_mode             = "bridge"
  memory                   = "512"
  task_role_arn            = aws_iam_role.task.arn

  volume {
    name      = "docker-sock"
    host_path = "/var/run/docker.sock"
  }

  volume {
    name      = "tmp"
    host_path = "/tmp"
  }

  container_definitions = jsonencode([
    {
      name = "autojudge"
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.autojudge.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "autojudge"
        }
      }
      image = "${var.autojudge_image}:${var.app_version}"
      environment = [
        { name = "ENV", value = var.environment },
        { name = "VERSION", value = var.app_version },
        { name = "WORKERS", value = "1" },
        { name = "AWS_REGION", value = var.aws_region },
        { name = "AWS_S3_BUCKET", value = var.core_bucket_name },
        { name = "AWS_SQS_SUBMISSION_QUEUE", value = var.submission_queue_url },
        { name = "AWS_SQS_SUBMISSION_JUDGED_QUEUE", value = var.submission_judged_queue_url },
        { name = "OTEL_SDK_DISABLED", value = "false" },
        { name = "OTEL_SERVICE_NAME", value = "autojudge" },
        { name = "OTEL_SERVICE_NAMESPACE", value = "forseti" },
        { name = "OTEL_EXPORTER_OTLP_ENDPOINT", value = var.otel_endpoint },
        { name = "OTEL_EXPORTER_OTLP_PROTOCOL", value = "http/protobuf" },
        { name = "OTEL_TRACES_EXPORTER", value = "otlp" },
        { name = "OTEL_METRICS_EXPORTER", value = "otlp" },
        { name = "OTEL_LOGS_EXPORTER", value = "otlp" },
        { name = "PORT", value = "8081" },
      ]
      mountPoints = [
        { sourceVolume = "docker-sock", containerPath = "/var/run/docker.sock" },
        { sourceVolume = "tmp", containerPath = "/tmp" },
      ]
      healthCheck = {
        command     = ["CMD-SHELL", "curl -f http://localhost:8081/health || exit 1"]
        interval    = 30
        timeout     = 5
        retries     = 3
        startPeriod = 10
      }
    }
  ])

  tags = {
    Name = "${local.identifier}-task"
  }
}

resource "aws_ecs_service" "autojudge" {
  name            = "${local.identifier}-service"
  cluster         = aws_ecs_cluster.autojudge.id
  task_definition = aws_ecs_task_definition.autojudge.arn

  desired_count = 1
  launch_type   = "EC2"

  deployment_minimum_healthy_percent = 0
  deployment_maximum_percent         = 100

  tags = {
    Name = "${local.identifier}-service"
  }
}

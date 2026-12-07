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
      },
      {
        Action = ["logs:CreateLogStream", "logs:PutLogEvents", "logs:DescribeLogStreams"]
        Effect = "Allow"
        Resource = [
          aws_cloudwatch_log_group.otel_logs.arn,
          "${aws_cloudwatch_log_group.otel_logs.arn}:*",
          aws_cloudwatch_log_group.otel_metrics.arn,
          "${aws_cloudwatch_log_group.otel_metrics.arn}:*",
        ]
      },
      {
        Action   = ["xray:PutTraceSegments", "xray:PutTelemetryRecords"]
        Effect   = "Allow"
        Resource = "*"
      }
    ]
  })
}

# ---------------
# CloudWatch logs
# ---------------
resource "aws_cloudwatch_log_group" "telemetry" {
  name              = "/ecs/${local.identifier}"
  retention_in_days = 7

  tags = {
    Name = "/ecs/${local.identifier}"
  }
}

# The collector copies the OTLP logs it receives here, and writes metrics here in
# Embedded Metric Format, which CloudWatch turns into metrics in the Forseti
# namespace. Traces go to X-Ray.
resource "aws_cloudwatch_log_group" "otel_logs" {
  name              = "/otel/${local.identifier}/logs"
  retention_in_days = 7

  tags = {
    Name = "/otel/${local.identifier}/logs"
  }
}

resource "aws_cloudwatch_log_group" "otel_metrics" {
  name              = "/otel/${local.identifier}/metrics"
  retention_in_days = 7

  tags = {
    Name = "/otel/${local.identifier}/metrics"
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
  vpc_security_group_ids = [var.telemetry_sg_id]
  subnet_id              = var.public_subnet_ids[0]

  user_data = <<-EOF
              #!/bin/bash
              echo "ECS_CLUSTER=${aws_ecs_cluster.telemetry.name}" >> /etc/ecs/ecs.config
              EOF

  tags = {
    Name = "${local.identifier}-instance"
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
      name = "otel-lgtm"
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.telemetry.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "otel-lgtm"
        }
      }
      image = "${var.otel_lgtm_image}:${var.app_version}"
      healthCheck = {
        command     = ["CMD", "/otel-lgtm/docker/healthcheck.sh"]
        interval    = 15
        timeout     = 5
        retries     = 5
        startPeriod = 30
      }
      environment = [
        { name = "GF_SECURITY_ADMIN_USER", value = "root" },
        { name = "GF_AUTH_ANONYMOUS_ENABLED", value = "false" },
        { name = "AWS_REGION", value = var.aws_region },
        { name = "CLOUDWATCH_LOGS_LOG_GROUP", value = aws_cloudwatch_log_group.otel_logs.name },
        { name = "CLOUDWATCH_METRICS_LOG_GROUP", value = aws_cloudwatch_log_group.otel_metrics.name },
      ]
      secrets = [
        { name = "GF_SECURITY_ADMIN_PASSWORD", valueFrom = var.root_password_parameter_arn }
      ]
      portMappings = [
        { containerPort = 3000, hostPort = 3000 },
        { containerPort = 4317, hostPort = 4317 },
        { containerPort = 4318, hostPort = 4318 },
        { containerPort = 12347, hostPort = 12347 },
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

# ----------
# Elastic IP
# ----------
resource "aws_eip" "telemetry" {
  instance = aws_instance.telemetry.id
  domain   = "vpc"

  tags = {
    Name = "${local.identifier}-eip"
  }
}

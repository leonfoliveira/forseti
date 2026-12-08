locals {
  identifier = "${var.app_name}-${var.environment}-core"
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
        Resource = var.core_db_password_arn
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
        Resource = "${var.core_bucket_arn}/*"
      },
      {
        Action   = ["sqs:SendMessage"]
        Effect   = "Allow"
        Resource = var.submission_queue_arn
      },
      {
        Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"]
        Effect   = "Allow"
        Resource = [var.submission_failed_queue_arn, var.submission_judged_queue_arn, var.auto_freeze_queue_arn]
      },
      {
        Action   = "iam:PassRole"
        Effect   = "Allow"
        Resource = aws_iam_role.auto_freeze.arn
      },
      {
        Action   = ["scheduler:CreateSchedule", "scheduler:UpdateSchedule", "scheduler:DeleteSchedule", "scheduler:GetSchedule"]
        Effect   = "Allow"
        Resource = "*"
      },
      {
        Action   = "ssm:GetParameter"
        Effect   = "Allow"
        Resource = var.root_password_parameter_arn
      }
    ]
  })
}

# -------------------------------
# Scheduler for auto freeze tasks
# -------------------------------
resource "aws_iam_role" "auto_freeze" {
  name = "${local.identifier}-auto-freeze-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action    = "sts:AssumeRole"
        Effect    = "Allow"
        Principal = { Service = "scheduler.amazonaws.com" }
      }
    ]
  })

  tags = {
    Name = "${local.identifier}-auto-freeze-role"
  }
}

resource "aws_iam_role_policy" "auto_freeze" {
  name = "${local.identifier}-auto-freeze-policy"
  role = aws_iam_role.auto_freeze.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["sqs:SendMessage"]
        Resource = var.auto_freeze_queue_arn
      }
    ]
  })
}

# ---------------
# CloudWatch logs
# ---------------
resource "aws_cloudwatch_log_group" "core" {
  name              = "/ecs/${local.identifier}"
  retention_in_days = 7

  tags = {
    Name = "/ecs/${local.identifier}"
  }
}

# ------------------
# Core ECS resources
# ------------------
resource "aws_ecs_cluster" "core" {
  name = "${local.identifier}-cluster"

  tags = {
    Name = "${local.identifier}-cluster"
  }
}

resource "aws_instance" "core" {
  ami                    = data.aws_ssm_parameter.ami.value
  instance_type          = "t3.small"
  iam_instance_profile   = aws_iam_instance_profile.instance.name
  vpc_security_group_ids = [var.core_sg_id]
  subnet_id              = var.public_subnet_ids[0]

  user_data = <<-EOF
              #!/bin/bash
              echo "ECS_CLUSTER=${aws_ecs_cluster.core.name}" >> /etc/ecs/ecs.config
              EOF

  tags = {
    Name = "${local.identifier}-instance"
  }
}

resource "aws_ecs_task_definition" "core" {
  family                   = "${local.identifier}-task"
  requires_compatibilities = ["EC2"]
  network_mode             = "bridge"
  memory                   = "768"
  task_role_arn            = aws_iam_role.task.arn
  execution_role_arn       = aws_iam_role.execution.arn

  container_definitions = jsonencode([
    {
      name = "migration"
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.core.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "migration"
        }
      }
      image     = "${var.core_migration_image}:${var.app_version}"
      essential = false
      command   = ["-connectRetries=60", "migrate"]
      environment = [
        { name = "FLYWAY_URL", value = "jdbc:postgresql://${var.core_db_endpoint}:${var.core_db_port}/${var.core_db_name}" },
        { name = "FLYWAY_USER", value = var.core_db_username },
        { name = "JAVA_ARGS", value = "-Xmx256m" },
      ]
      secrets = [
        { name = "FLYWAY_PASSWORD", valueFrom = var.core_db_password_arn }
      ]
    },
    {
      name = "core"
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.core.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "core"
        }
      }
      image     = "${var.core_image}:${var.app_version}"
      essential = true
      dependsOn = [
        { containerName = "migration", condition = "SUCCESS" }
      ]
      environment = [
        { name = "SPRING_PROFILES_ACTIVE", value = var.environment },
        { name = "ENV", value = var.environment },
        { name = "VERSION", value = var.app_version },
        { name = "AWS_REGION", value = var.aws_region },
        { name = "AWS_SSM_ROOT_PASSWORD_PARAMETER_NAME", value = var.root_password_parameter },
        { name = "AWS_S3_BUCKET", value = var.core_bucket_name },
        { name = "AWS_S3_SIGNED_DOWNLOAD_URL_EXPIRATION_SECONDS", value = "3600" },
        { name = "AWS_S3_SIGNED_UPLOAD_URL_EXPIRATION_SECONDS", value = "3600" },
        { name = "AWS_SQS_SUBMISSION_QUEUE_URL", value = var.submission_queue_url },
        { name = "AWS_SQS_SUBMISSION_FAILED_QUEUE_URL", value = var.submission_failed_queue_url },
        { name = "AWS_SQS_SUBMISSION_JUDGED_QUEUE_URL", value = var.submission_judged_queue_url },
        { name = "AWS_SQS_AUTO_FREEZE_QUEUE_URL", value = var.auto_freeze_queue_url },
        { name = "AWS_SQS_AUTO_FREEZE_QUEUE_ARN", value = var.auto_freeze_queue_arn },
        { name = "AWS_AUTO_FREEZE_SCHEDULER_ROLE_ARN", value = aws_iam_role.auto_freeze.arn },
        { name = "DB_URL", value = "jdbc:postgresql://${var.core_db_endpoint}:${var.core_db_port}/${var.core_db_name}" },
        { name = "DB_USER", value = var.core_db_username },
        { name = "REDIS_HOST", value = var.core_cache_endpoint },
        { name = "REDIS_PORT", value = tostring(var.core_cache_port) },
        { name = "REDIS_SSL_ENABLED", value = "false" },
        { name = "OTEL_SDK_DISABLED", value = "false" },
        { name = "OTEL_SERVICE_NAME", value = "core" },
        { name = "OTEL_EXPORTER_OTLP_ENDPOINT", value = var.otel_endpoint },
        { name = "OTEL_EXPORTER_OTLP_PROTOCOL", value = "http/protobuf" },
        { name = "OTEL_TRACES_EXPORTER", value = "otlp" },
        { name = "OTEL_METRICS_EXPORTER", value = "otlp" },
        { name = "OTEL_LOGS_EXPORTER", value = "otlp" },
        { name = "COOKIE_DOMAIN", value = var.domain_name },
        { name = "COOKIE_SECURE", value = "true" },
        { name = "ALLOWED_ORIGINS", value = "https://*.${var.domain_name}" },
        { name = "SESSION_EXPIRATION_SECONDS", value = "43200" },
        { name = "SESSION_ROOT_EXPIRATION_SECONDS", value = "900" },
        { name = "API_PORT", value = "8080" },
      ]
      secrets = [
        { name = "DB_PASSWORD", valueFrom = var.core_db_password_arn }
      ]
      healthCheck = {
        command     = ["CMD-SHELL", "curl -f http://localhost:8080/actuator/health || exit 1"]
        interval    = 30
        timeout     = 5
        retries     = 3
        startPeriod = 60
      }
      portMappings = [
        {
          containerPort = 8080
          hostPort      = 80
        }
      ]
    }
  ])

  tags = {
    Name = "${local.identifier}-task"
  }
}

resource "aws_ecs_service" "core" {
  name            = "${local.identifier}-service"
  cluster         = aws_ecs_cluster.core.id
  task_definition = aws_ecs_task_definition.core.arn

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
resource "aws_eip" "core" {
  instance = aws_instance.core.id
  domain   = "vpc"

  tags = {
    Name = "${local.identifier}-eip"
  }
}

# ------------------------------------------
# CloudFront and DNS for HTTPS on api.<domain>
# ------------------------------------------
data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "all_viewer_except_host_header" {
  name = "Managed-AllViewerExceptHostHeader"
}

resource "aws_cloudfront_distribution" "core" {
  enabled         = true
  is_ipv6_enabled = true
  price_class     = "PriceClass_100"
  aliases         = ["api.${var.domain_name}"]

  origin {
    domain_name = aws_eip.core.public_dns
    origin_id   = "CoreOrigin"

    custom_origin_config {
      http_port                = 80
      https_port               = 443
      origin_protocol_policy   = "http-only"
      origin_ssl_protocols     = ["TLSv1.2"]
      origin_read_timeout      = 60
      origin_keepalive_timeout = 60
    }
  }

  default_cache_behavior {
    allowed_methods        = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods         = ["GET", "HEAD"]
    target_origin_id       = "CoreOrigin"
    viewer_protocol_policy = "https-only"

    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer_except_host_header.id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = var.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  tags = {
    Name = "${local.identifier}-cdn"
  }
}

resource "aws_route53_record" "core" {
  for_each = toset(["A", "AAAA"])

  zone_id = var.hosted_zone_id
  name    = "api.${var.domain_name}"
  type    = each.value

  alias {
    name                   = aws_cloudfront_distribution.core.domain_name
    zone_id                = aws_cloudfront_distribution.core.hosted_zone_id
    evaluate_target_health = false
  }
}

data "aws_partition" "current" {}
data "aws_caller_identity" "current" {}

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "all_viewer_except_host_header" {
  name = "Managed-AllViewerExceptHostHeader"
}

locals {
  prefix               = "${var.environment}-${var.name}"
  origin_verify_header = "X-Origin-Verify"
}

resource "aws_security_group" "alb" {
  name        = "${local.prefix}-core-alb-sg"
  description = "CloudFront HTTP access to the Core load balancer."
  vpc_id      = var.vpc_id

  ingress {
    description     = "HTTP from CloudFront origin-facing addresses."
    from_port       = 80
    to_port         = 80
    protocol        = "tcp"
    prefix_list_ids = [data.aws_ec2_managed_prefix_list.cloudfront.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.prefix}-core-alb-sg"
  }
}

resource "aws_security_group" "task" {
  name        = "${local.prefix}-core-task-sg"
  description = "Core task traffic."
  vpc_id      = var.vpc_id

  ingress {
    description     = "Core HTTP from the load balancer."
    from_port       = 8080
    to_port         = 8080
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.prefix}-core-task-sg"
  }
}

resource "aws_lb" "this" {
  name               = "${local.prefix}-core-alb"
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = var.public_subnet_ids

  tags = {
    Name = "${local.prefix}-core-alb"
  }
}

resource "aws_lb_target_group" "this" {
  name        = "${local.prefix}-core-tg"
  port        = 8080
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = var.vpc_id

  health_check {
    path                = "/actuator/health"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    interval            = 30
    timeout             = 5
    matcher             = "200"
  }

  tags = {
    Name = "${local.prefix}-core-tg"
  }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.this.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "fixed-response"

    fixed_response {
      content_type = "text/plain"
      message_body = "Forbidden"
      status_code  = "403"
    }
  }

  tags = {
    Name = "${local.prefix}-core-alb-listener"
  }
}

resource "random_password" "origin_verify" {
  length  = 32
  special = false
}

resource "aws_lb_listener_rule" "cloudfront" {
  listener_arn = aws_lb_listener.http.arn
  priority     = 1

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.this.arn
  }

  condition {
    http_header {
      http_header_name = local.origin_verify_header
      values           = [random_password.origin_verify.result]
    }
  }

  tags = {
    Name = "${local.prefix}-core-alb-cloudfront-rule"
  }
}

resource "aws_scheduler_schedule_group" "this" {
  name = "${local.prefix}-core-schedule-group"

  tags = {
    Name = "${local.prefix}-core-schedule-group"
  }
}

resource "aws_iam_role" "scheduler" {
  name = "${local.prefix}-core-scheduler-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "scheduler.amazonaws.com"
      }
      Action = "sts:AssumeRole"
      Condition = {
        StringEquals = {
          "aws:SourceAccount" = data.aws_caller_identity.current.account_id
        }
        ArnEquals = {
          "aws:SourceArn" = aws_scheduler_schedule_group.this.arn
        }
      }
    }]
  })

  tags = {
    Name = "${local.prefix}-core-scheduler-role"
  }
}

resource "aws_iam_role_policy" "scheduler" {
  role = aws_iam_role.scheduler.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["sqs:SendMessage"]
      Resource = var.queue_arns["auto-freeze-queue"]
    }]
  })
}

resource "aws_iam_role" "task" {
  name = "${local.prefix}-core-task-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = {
    Name = "${local.prefix}-core-task-role"
  }
}

resource "aws_iam_role_policy" "task" {
  role = aws_iam_role.task.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = "arn:${data.aws_partition.current.partition}:s3:::${var.bucket_name}"
      },
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
        Resource = "arn:${data.aws_partition.current.partition}:s3:::${var.bucket_name}/*"
      },
      {
        Effect   = "Allow"
        Action   = ["sqs:SendMessage"]
        Resource = var.queue_arns["submission-queue"]
      },
      {
        Effect = "Allow"
        Action = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:ChangeMessageVisibility", "sqs:GetQueueAttributes"]
        Resource = [
          var.queue_arns["submission-failed-queue"],
          var.queue_arns["submission-judged-queue"],
          var.queue_arns["auto-freeze-queue"]
        ]
      },
      {
        Effect   = "Allow"
        Action   = ["scheduler:CreateSchedule", "scheduler:DeleteSchedule"]
        Resource = "arn:${data.aws_partition.current.partition}:scheduler:${var.region}:${data.aws_caller_identity.current.account_id}:schedule/${aws_scheduler_schedule_group.this.name}/auto-freeze-*"
      },
      {
        Effect   = "Allow"
        Action   = ["iam:PassRole"]
        Resource = aws_iam_role.scheduler.arn
        Condition = {
          StringEquals = { "iam:PassedToService" = "scheduler.amazonaws.com" }
        }
      },
      {
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = var.root_password_secret_arn
      }
    ]
  })
}

resource "aws_iam_role" "execution" {
  name = "${local.prefix}-core-execution-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = {
    Name = "${local.prefix}-core-execution-role"
  }
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "execution_secret" {
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = var.db_secret_arn
    }]
  })
}

resource "aws_ecs_cluster" "this" {
  name = "${local.prefix}-core-cluster"

  tags = {
    Name = "${local.prefix}-core-cluster"
  }
}

resource "aws_cloudwatch_log_group" "this" {
  name              = "/ecs/${local.prefix}-core"
  retention_in_days = 30

  tags = {
    Name = "/ecs/${local.prefix}-core"
  }
}

resource "aws_ecs_task_definition" "this" {
  family                   = "${local.prefix}-core-task"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "512"
  memory                   = "1024"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  container_definitions = jsonencode([{
    name      = "core"
    image     = var.image
    essential = true
    portMappings = [{
      containerPort = 8080
      protocol      = "tcp"
    }]
    environment = [
      { name = "SPRING_PROFILES_ACTIVE", value = var.environment },
      { name = "ENV", value = var.environment },
      { name = "VERSION", value = var.release_version },
      { name = "AWS_REGION", value = var.region },
      { name = "AWS_S3_BUCKET", value = var.bucket_name },
      { name = "AWS_SQS_SUBMISSION_QUEUE_URL", value = var.queue_urls["submission-queue"] },
      { name = "AWS_SQS_SUBMISSION_FAILED_QUEUE_URL", value = var.queue_urls["submission-failed-queue"] },
      { name = "AWS_SQS_SUBMISSION_JUDGED_QUEUE_URL", value = var.queue_urls["submission-judged-queue"] },
      { name = "AWS_SQS_AUTO_FREEZE_QUEUE_URL", value = var.queue_urls["auto-freeze-queue"] },
      { name = "AWS_SQS_AUTO_FREEZE_QUEUE_ARN", value = var.queue_arns["auto-freeze-queue"] },
      { name = "AWS_AUTO_FREEZE_SCHEDULER_ROLE_ARN", value = aws_iam_role.scheduler.arn },
      { name = "AWS_AUTO_FREEZE_SCHEDULER_GROUP", value = aws_scheduler_schedule_group.this.name },
      { name = "AWS_SECRETS_MANAGER_ROOT_PASSWORD_SECRET_NAME", value = var.root_password_secret_arn },
      { name = "DB_URL", value = "jdbc:postgresql://${var.db_endpoint}:${var.db_port}/${var.db_name}" },
      { name = "DB_USER", value = var.db_user },
      { name = "DB_PASSWORD_FILE", value = "/run/secrets/db_password" },
      { name = "REDIS_HOST", value = var.redis_endpoint },
      { name = "REDIS_PORT", value = tostring(var.redis_port) },
      { name = "REDIS_SSL_ENABLED", value = "true" },
      { name = "COOKIE_SECURE", value = "true" },
      { name = "COOKIE_DOMAIN", value = aws_cloudfront_distribution.this.domain_name },
      { name = "ALLOWED_ORIGINS", value = join(",", var.allowed_origins) },
      { name = "OTEL_SDK_DISABLED", value = "false" },
      { name = "OTEL_SERVICE_NAME", value = "core" },
      { name = "OTEL_EXPORTER_OTLP_ENDPOINT", value = var.otlp_endpoint },
      { name = "OTEL_EXPORTER_OTLP_PROTOCOL", value = "http/protobuf" },
      { name = "OTEL_TRACES_EXPORTER", value = "otlp" },
      { name = "OTEL_METRICS_EXPORTER", value = "otlp" },
      { name = "OTEL_LOGS_EXPORTER", value = "otlp" }
    ]
    secrets = [
      { name = "DB_PASSWORD", valueFrom = "${var.db_secret_arn}:password::" }
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.this.name
        awslogs-region        = var.region
        awslogs-stream-prefix = "core"
      }
    }
    healthCheck = {
      command     = ["CMD-SHELL", "curl -fsS http://localhost:8080/actuator/health || exit 1"]
      interval    = 30
      timeout     = 5
      retries     = 3
      startPeriod = 60
    }
  }])

  tags = {
    Name = "${local.prefix}-core-task"
  }
}

resource "aws_cloudwatch_log_group" "migration" {
  name              = "/ecs/${local.prefix}-core-migration"
  retention_in_days = 30

  tags = {
    Name = "/ecs/${local.prefix}-core-migration"
  }
}

# Run on demand inside the VPC to apply Flyway migrations before Core rolls out.
resource "aws_ecs_task_definition" "migration" {
  family                   = "${local.prefix}-core-migration-task"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.execution.arn

  container_definitions = jsonencode([{
    name      = "migration"
    image     = var.migration_image
    essential = true
    command   = ["migrate"]
    environment = [
      { name = "FLYWAY_URL", value = "jdbc:postgresql://${var.db_endpoint}:${var.db_port}/${var.db_name}" },
      { name = "FLYWAY_USER", value = var.db_user },
      { name = "FLYWAY_CONNECT_RETRIES", value = "10" }
    ]
    secrets = [
      { name = "FLYWAY_PASSWORD", valueFrom = "${var.db_secret_arn}:password::" }
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.migration.name
        awslogs-region        = var.region
        awslogs-stream-prefix = "migration"
      }
    }
  }])

  tags = {
    Name = "${local.prefix}-core-migration-task"
  }

  depends_on = [
    aws_iam_role_policy_attachment.execution,
    aws_iam_role_policy.execution_secret
  ]
}

resource "aws_ecs_service" "this" {
  name                    = "${local.prefix}-core-service"
  cluster                 = aws_ecs_cluster.this.id
  task_definition         = aws_ecs_task_definition.this.arn
  desired_count           = var.desired_count
  launch_type             = "FARGATE"
  enable_ecs_managed_tags = true
  propagate_tags          = "SERVICE"

  network_configuration {
    subnets          = var.private_subnet_ids
    security_groups  = [aws_security_group.task.id]
    assign_public_ip = false
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.this.arn
    container_name   = "core"
    container_port   = 8080
  }

  health_check_grace_period_seconds = 120

  depends_on = [
    aws_lb_listener.http,
    aws_lb_listener_rule.cloudfront,
    aws_iam_role_policy.task,
    aws_iam_role_policy.scheduler,
    aws_iam_role_policy_attachment.execution,
    aws_iam_role_policy.execution_secret
  ]

  tags = {
    Name = "${local.prefix}-core-service"
  }
}

resource "aws_cloudfront_distribution" "this" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = "${local.prefix}-core-cdn"
  price_class     = var.cloudfront_price_class

  origin {
    origin_id   = "core-alb"
    domain_name = aws_lb.this.dns_name

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "http-only"
      origin_ssl_protocols   = ["TLSv1.2"]
      origin_read_timeout    = 60
    }

    custom_header {
      name  = local.origin_verify_header
      value = random_password.origin_verify.result
    }
  }

  default_cache_behavior {
    target_origin_id         = "core-alb"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = false
    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer_except_host_header.id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }

  tags = {
    Name = "${local.prefix}-core-cdn"
  }
}

data "aws_partition" "current" {}
data "aws_caller_identity" "current" {}
data "aws_default_tags" "current" {}

data "aws_ssm_parameter" "ecs_ami" {
  name = "/aws/service/ecs/optimized-ami/amazon-linux-2023/recommended/image_id"
}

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
  # One extra host per task lets a rolling deployment start the new tasks first.
  max_host_count = max(var.desired_count * 2, 1)
  host_tags = merge(data.aws_default_tags.current.tags, {
    Name = "${local.prefix}-core-host"
  })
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

resource "aws_security_group" "host" {
  name        = "${local.prefix}-core-host-sg"
  description = "Core host traffic."
  vpc_id      = var.vpc_id

  ingress {
    description     = "Core HTTP on the ECS dynamic host ports from the load balancer."
    from_port       = 32768
    to_port         = 65535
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
    Name = "${local.prefix}-core-host-sg"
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
  name                 = "${local.prefix}-core-host-tg"
  port                 = 8080
  protocol             = "HTTP"
  target_type          = "instance"
  vpc_id               = var.vpc_id
  deregistration_delay = 30

  health_check {
    path                = "/actuator/health"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    interval            = 30
    timeout             = 5
    matcher             = "200"
  }

  tags = {
    Name = "${local.prefix}-core-host-tg"
  }

  # The listener rule keeps pointing at the old target group until the new one exists.
  lifecycle {
    create_before_destroy = true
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
        Action   = ["ssm:GetParameter"]
        Resource = var.root_password_parameter_arn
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
      Action   = ["ssm:GetParameters"]
      Resource = var.db_password_parameter_arn
    }]
  })
}

resource "aws_ecs_cluster" "this" {
  name = "${local.prefix}-core-cluster"

  tags = {
    Name = "${local.prefix}-core-cluster"
  }
}

resource "aws_iam_role" "host" {
  name = "${local.prefix}-core-host-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = {
    Name = "${local.prefix}-core-host-role"
  }
}

resource "aws_iam_role_policy_attachment" "host" {
  role       = aws_iam_role.host.name
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/service-role/AmazonEC2ContainerServiceforEC2Role"
}

resource "aws_iam_instance_profile" "host" {
  name = "${local.prefix}-core-host-instance-profile"
  role = aws_iam_role.host.name

  tags = {
    Name = "${local.prefix}-core-host-instance-profile"
  }
}

# Hosts run in the public subnets with a public IP, so tasks reach AWS APIs without a NAT gateway.
resource "aws_launch_template" "host" {
  name_prefix            = "${local.prefix}-core-host-"
  image_id               = data.aws_ssm_parameter.ecs_ami.insecure_value
  instance_type          = var.instance_type
  vpc_security_group_ids = [aws_security_group.host.id]

  iam_instance_profile {
    name = aws_iam_instance_profile.host.name
  }

  # Unlimited burst credits are billed on top of the instance hours.
  dynamic "credit_specification" {
    for_each = startswith(var.instance_type, "t") ? [1] : []

    content {
      cpu_credits = "standard"
    }
  }

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  block_device_mappings {
    device_name = "/dev/xvda"

    ebs {
      volume_size           = 30
      volume_type           = "gp3"
      encrypted             = true
      delete_on_termination = true
    }
  }

  user_data = base64encode(<<-EOT
    #!/bin/bash
    echo 'ECS_CLUSTER=${aws_ecs_cluster.this.name}' >> /etc/ecs/ecs.config
  EOT
  )

  tag_specifications {
    resource_type = "instance"
    tags          = local.host_tags
  }

  tag_specifications {
    resource_type = "volume"
    tags          = local.host_tags
  }

  tag_specifications {
    resource_type = "network-interface"
    tags          = local.host_tags
  }

  tags = {
    Name = "${local.prefix}-core-host-launch-template"
  }
}

resource "aws_autoscaling_group" "host" {
  name                  = "${local.prefix}-core-asg"
  min_size              = 0
  max_size              = local.max_host_count
  vpc_zone_identifier   = var.public_subnet_ids
  protect_from_scale_in = true

  launch_template {
    id      = aws_launch_template.host.id
    version = tostring(aws_launch_template.host.latest_version)
  }

  tag {
    key                 = "AmazonECSManaged"
    value               = "true"
    propagate_at_launch = true
  }

  dynamic "tag" {
    for_each = merge(data.aws_default_tags.current.tags, {
      Name = "${local.prefix}-core-asg"
    })

    content {
      key                 = tag.key
      value               = tag.value
      propagate_at_launch = false
    }
  }

  lifecycle {
    ignore_changes = [desired_capacity]
  }

  depends_on = [aws_iam_role_policy_attachment.host]
}

resource "aws_ecs_capacity_provider" "this" {
  name = "${local.prefix}-core-capacity-provider"

  auto_scaling_group_provider {
    auto_scaling_group_arn         = aws_autoscaling_group.host.arn
    managed_termination_protection = "ENABLED"

    managed_scaling {
      status                    = "ENABLED"
      target_capacity           = 100
      minimum_scaling_step_size = 1
      maximum_scaling_step_size = local.max_host_count
    }
  }

  tags = {
    Name = "${local.prefix}-core-capacity-provider"
  }
}

# The default strategy also places the migration task started by the deploy workflow.
resource "aws_ecs_cluster_capacity_providers" "this" {
  cluster_name       = aws_ecs_cluster.this.name
  capacity_providers = [aws_ecs_capacity_provider.this.name]

  default_capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.this.name
    weight            = 1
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
  requires_compatibilities = ["EC2"]
  network_mode             = "bridge"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  container_definitions = jsonencode([{
    name      = "core"
    image     = var.image
    essential = true
    cpu       = 1024
    memory    = 1024
    portMappings = [{
      containerPort = 8080
      hostPort      = 0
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
      { name = "AWS_SSM_ROOT_PASSWORD_PARAMETER_NAME", value = var.root_password_parameter_name },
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
      { name = "DB_PASSWORD", valueFrom = var.db_password_parameter_arn }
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
      command  = ["CMD-SHELL", "curl -fsS http://localhost:8080/actuator/health || exit 1"]
      interval = 30
      timeout  = 5
      retries  = 3
      # Burstable hosts in standard credit mode start the JVM slowly.
      startPeriod = 180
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
  requires_compatibilities = ["EC2"]
  network_mode             = "bridge"
  execution_role_arn       = aws_iam_role.execution.arn

  container_definitions = jsonencode([{
    name      = "migration"
    image     = var.migration_image
    essential = true
    cpu       = 256
    memory    = 512
    command   = ["migrate"]
    environment = [
      { name = "FLYWAY_URL", value = "jdbc:postgresql://${var.db_endpoint}:${var.db_port}/${var.db_name}" },
      { name = "FLYWAY_USER", value = var.db_user },
      { name = "FLYWAY_CONNECT_RETRIES", value = "10" }
    ]
    secrets = [
      { name = "FLYWAY_PASSWORD", valueFrom = var.db_password_parameter_arn }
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
  name            = "${local.prefix}-core-service"
  cluster         = aws_ecs_cluster.this.id
  task_definition = aws_ecs_task_definition.this.arn
  desired_count   = var.desired_count
  # Required to move the service from Fargate to the capacity provider.
  force_new_deployment    = true
  enable_ecs_managed_tags = true
  propagate_tags          = "SERVICE"

  capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.this.name
    weight            = 1
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.this.arn
    container_name   = "core"
    container_port   = 8080
  }

  health_check_grace_period_seconds = 300

  depends_on = [
    aws_ecs_cluster_capacity_providers.this,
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

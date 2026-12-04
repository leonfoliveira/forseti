data "aws_partition" "current" {}

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "all_viewer" {
  name = "Managed-AllViewer"
}

locals {
  prefix               = "${var.environment}-${var.name}"
  origin_verify_header = "X-Origin-Verify"
  domain_name          = aws_cloudfront_distribution.this.domain_name
  namespace            = aws_service_discovery_private_dns_namespace.this.name

  loki_url  = "http://loki.${local.namespace}:3100"
  mimir_url = "http://mimir.${local.namespace}:9009"
  tempo_url = "http://tempo.${local.namespace}:3200"

  # Loki, Mimir and Tempo read these from their baked-in configuration files.
  storage_environment = {
    AWS_REGION       = var.region
    S3_ENDPOINT      = "s3.${var.region}.amazonaws.com"
    RETENTION_PERIOD = "${var.retention_days * 24}h"
  }

  # Loki, Mimir, Tempo and Grafana keep in-memory state and must not run twice during a rollout.
  services = tomap({
    loki = {
      image       = var.images.loki
      cpu         = 512
      memory      = 1024
      ports       = [3100]
      singleton   = true
      environment = tomap(merge(local.storage_environment, { LOKI_BUCKET = var.bucket_names.loki }))
    }
    mimir = {
      image       = var.images.mimir
      cpu         = 1024
      memory      = 2048
      ports       = [9009]
      singleton   = true
      environment = tomap(merge(local.storage_environment, { MIMIR_BUCKET = var.bucket_names.mimir }))
    }
    tempo = {
      image       = var.images.tempo
      cpu         = 512
      memory      = 1024
      ports       = [3200, 4317]
      singleton   = true
      environment = tomap(merge(local.storage_environment, { TEMPO_BUCKET = var.bucket_names.tempo }))
    }
    alloy = {
      image     = var.images.alloy
      cpu       = 512
      memory    = 1024
      ports     = [4317, 4318, 12345, 12347]
      singleton = false
      environment = tomap({
        AWS_REGION           = var.region
        ENVIRONMENT          = var.environment
        LOKI_URL             = local.loki_url
        MIMIR_URL            = local.mimir_url
        TEMPO_OTLP_ENDPOINT  = "tempo.${local.namespace}:4317"
        FARO_ALLOWED_ORIGINS = join(",", var.faro_allowed_origins)
      })
    }
    grafana = {
      image     = var.images.grafana
      cpu       = 512
      memory    = 1024
      ports     = [3000]
      singleton = true
      environment = tomap({
        LOKI_URL                         = local.loki_url
        MIMIR_URL                        = local.mimir_url
        TEMPO_URL                        = local.tempo_url
        GF_SERVER_ROOT_URL               = "https://${local.domain_name}/"
        GF_SECURITY_ADMIN_USER           = "admin"
        GF_SECURITY_COOKIE_SECURE        = "true"
        GF_SECURITY_CSRF_TRUSTED_ORIGINS = local.domain_name
        GF_AUTH_ANONYMOUS_ENABLED        = "false"
        GF_USERS_ALLOW_SIGN_UP           = "false"
        GF_ANALYTICS_REPORTING_ENABLED   = "false"
        GF_ANALYTICS_CHECK_FOR_UPDATES   = "false"
      })
    }
  })

  load_balancers = {
    grafana = { target_group_arn = aws_lb_target_group.grafana.arn, port = 3000 }
    alloy   = { target_group_arn = aws_lb_target_group.faro.arn, port = 12347 }
  }

  bucket_policies = {
    loki  = var.bucket_names.loki
    mimir = var.bucket_names.mimir
    tempo = var.bucket_names.tempo
  }
}

resource "aws_security_group" "alb" {
  name        = "${local.prefix}-telemetry-alb-sg"
  description = "CloudFront HTTP access to the telemetry load balancer."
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
    Name = "${local.prefix}-telemetry-alb-sg"
  }
}

resource "aws_security_group" "task" {
  name        = "${local.prefix}-telemetry-task-sg"
  description = "Telemetry task traffic."
  vpc_id      = var.vpc_id

  ingress {
    description = "Traffic between the telemetry services."
    from_port   = 0
    to_port     = 65535
    protocol    = "tcp"
    self        = true
  }

  ingress {
    description     = "OTLP from the instrumented services."
    from_port       = 4317
    to_port         = 4318
    protocol        = "tcp"
    security_groups = var.otlp_client_security_group_ids
  }

  ingress {
    description     = "Grafana from the load balancer."
    from_port       = 3000
    to_port         = 3000
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  ingress {
    description     = "Alloy health check and Faro receiver from the load balancer."
    from_port       = 12345
    to_port         = 12347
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
    Name = "${local.prefix}-telemetry-task-sg"
  }
}

resource "aws_lb" "this" {
  name               = "${local.prefix}-telemetry-alb"
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = var.public_subnet_ids

  tags = {
    Name = "${local.prefix}-telemetry-alb"
  }
}

resource "aws_lb_target_group" "grafana" {
  name        = "${local.prefix}-grafana-tg"
  port        = 3000
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = var.vpc_id

  health_check {
    path                = "/api/health"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    interval            = 30
    timeout             = 5
    matcher             = "200"
  }

  tags = {
    Name = "${local.prefix}-grafana-tg"
  }
}

resource "aws_lb_target_group" "faro" {
  name        = "${local.prefix}-faro-tg"
  port        = 12347
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = var.vpc_id

  # The Faro receiver has no health endpoint; check Alloy's HTTP server instead.
  health_check {
    port                = "12345"
    path                = "/-/ready"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    interval            = 30
    timeout             = 5
    matcher             = "200"
  }

  tags = {
    Name = "${local.prefix}-faro-tg"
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
    Name = "${local.prefix}-telemetry-alb-listener"
  }
}

resource "random_password" "origin_verify" {
  length  = 32
  special = false
}

resource "aws_lb_listener_rule" "faro" {
  listener_arn = aws_lb_listener.http.arn
  priority     = 1

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.faro.arn
  }

  condition {
    http_header {
      http_header_name = local.origin_verify_header
      values           = [random_password.origin_verify.result]
    }
  }

  condition {
    path_pattern {
      values = ["/collect", "/collect/*"]
    }
  }

  tags = {
    Name = "${local.prefix}-faro-rule"
  }
}

resource "aws_lb_listener_rule" "grafana" {
  listener_arn = aws_lb_listener.http.arn
  priority     = 2

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.grafana.arn
  }

  condition {
    http_header {
      http_header_name = local.origin_verify_header
      values           = [random_password.origin_verify.result]
    }
  }

  tags = {
    Name = "${local.prefix}-grafana-rule"
  }
}

resource "aws_cloudfront_distribution" "this" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = "${local.prefix}-telemetry-cdn"
  price_class     = var.cloudfront_price_class

  origin {
    origin_id   = "telemetry-alb"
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

  # The load balancer routes /collect to the Faro receiver and everything else to Grafana.
  default_cache_behavior {
    target_origin_id         = "telemetry-alb"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = true
    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer.id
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
    Name = "${local.prefix}-telemetry-cdn"
  }
}

resource "aws_service_discovery_private_dns_namespace" "this" {
  name        = "${local.prefix}.internal"
  description = "Private DNS names of the telemetry services."
  vpc         = var.vpc_id

  tags = {
    Name = "${local.prefix}.internal"
  }
}

resource "aws_service_discovery_service" "this" {
  for_each = local.services

  name = each.key

  dns_config {
    namespace_id   = aws_service_discovery_private_dns_namespace.this.id
    routing_policy = "MULTIVALUE"

    dns_records {
      ttl  = 10
      type = "A"
    }
  }

  tags = {
    Name = "${local.prefix}-${each.key}-discovery"
  }
}

resource "aws_cloudwatch_log_group" "this" {
  name              = "/ecs/${local.prefix}-telemetry"
  retention_in_days = 30

  tags = {
    Name = "/ecs/${local.prefix}-telemetry"
  }
}

resource "aws_iam_role" "execution" {
  name = "${local.prefix}-telemetry-execution-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = {
    Name = "${local.prefix}-telemetry-execution-role"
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
      Resource = var.grafana_admin_password_secret_arn
    }]
  })
}

resource "aws_iam_role" "task" {
  for_each = local.services

  name = "${local.prefix}-${each.key}-task-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = {
    Name = "${local.prefix}-${each.key}-task-role"
  }
}

resource "aws_iam_role_policy" "storage" {
  for_each = local.bucket_policies

  role = aws_iam_role.task[each.key].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = "arn:${data.aws_partition.current.partition}:s3:::${each.value}"
      },
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:GetObjectTagging", "s3:PutObjectTagging"]
        Resource = "arn:${data.aws_partition.current.partition}:s3:::${each.value}/*"
      }
    ]
  })
}

resource "aws_iam_role_policy" "cloudwatch" {
  role = aws_iam_role.task["alloy"].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "tag:GetResources",
        "cloudwatch:GetMetricData",
        "cloudwatch:GetMetricStatistics",
        "cloudwatch:ListMetrics",
        "ec2:DescribeTags",
        "ec2:DescribeInstances",
        "ec2:DescribeRegions",
        "iam:ListAccountAliases"
      ]
      Resource = "*"
    }]
  })
}

resource "aws_ecs_cluster" "this" {
  name = "${local.prefix}-telemetry-cluster"

  tags = {
    Name = "${local.prefix}-telemetry-cluster"
  }
}

resource "aws_ecs_task_definition" "this" {
  for_each = local.services

  family                   = "${local.prefix}-${each.key}-task"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = tostring(each.value.cpu)
  memory                   = tostring(each.value.memory)
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task[each.key].arn

  container_definitions = jsonencode([{
    name         = each.key
    image        = each.value.image
    essential    = true
    portMappings = [for port in each.value.ports : { containerPort = port, protocol = "tcp" }]
    environment  = [for key, value in each.value.environment : { name = key, value = value }]
    secrets = each.key == "grafana" ? [
      { name = "GF_SECURITY_ADMIN_PASSWORD", valueFrom = var.grafana_admin_password_secret_arn }
    ] : []
    # Gives the storage services time to flush their in-memory data to S3.
    stopTimeout = each.value.singleton ? 120 : 30
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.this.name
        awslogs-region        = var.region
        awslogs-stream-prefix = each.key
      }
    }
  }])

  tags = {
    Name = "${local.prefix}-${each.key}-task"
  }
}

resource "aws_ecs_service" "this" {
  for_each = local.services

  name                               = "${local.prefix}-${each.key}-service"
  cluster                            = aws_ecs_cluster.this.id
  task_definition                    = aws_ecs_task_definition.this[each.key].arn
  desired_count                      = 1
  launch_type                        = "FARGATE"
  deployment_minimum_healthy_percent = each.value.singleton ? 0 : 100
  deployment_maximum_percent         = each.value.singleton ? 100 : 200
  health_check_grace_period_seconds  = contains(keys(local.load_balancers), each.key) ? 120 : null
  enable_ecs_managed_tags            = true
  propagate_tags                     = "SERVICE"

  network_configuration {
    subnets          = var.private_subnet_ids
    security_groups  = [aws_security_group.task.id]
    assign_public_ip = false
  }

  service_registries {
    registry_arn = aws_service_discovery_service.this[each.key].arn
  }

  dynamic "load_balancer" {
    for_each = contains(keys(local.load_balancers), each.key) ? [local.load_balancers[each.key]] : []

    content {
      target_group_arn = load_balancer.value.target_group_arn
      container_name   = each.key
      container_port   = load_balancer.value.port
    }
  }

  depends_on = [
    aws_lb_listener_rule.faro,
    aws_lb_listener_rule.grafana,
    aws_iam_role_policy.storage,
    aws_iam_role_policy.cloudwatch,
    aws_iam_role_policy_attachment.execution,
    aws_iam_role_policy.execution_secret
  ]

  tags = {
    Name = "${local.prefix}-${each.key}-service"
  }
}

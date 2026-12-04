data "aws_partition" "current" {}

data "aws_default_tags" "current" {}

locals {
  prefix = "${var.environment}-${var.name}"
  backlog_queries = [
    { id = "visible", label = "Submission messages waiting", metric_name = "ApproximateNumberOfMessagesVisible", expression = null, return_data = false },
    { id = "inflight", label = "Submission messages in flight", metric_name = "ApproximateNumberOfMessagesNotVisible", expression = null, return_data = false },
    { id = "backlog", label = "Submission messages waiting and in flight", metric_name = null, expression = "FILL(visible, 0) + FILL(inflight, 0)", return_data = true },
  ]
  replica_queries = concat(
    [for query in local.backlog_queries : merge(query, { return_data = false })],
    [{ id = "replicas", label = "Autojudge replicas needed", metric_name = null, expression = "CEIL(backlog / ${var.desired_messages_by_replica})", return_data = true }],
  )
  host_tags = merge(data.aws_default_tags.current.tags, {
    Name = "${local.prefix}-autojudge-host"
  })
}

resource "aws_ecs_cluster" "this" {
  name = "${local.prefix}-autojudge-cluster"

  # Container Insights metrics are billed as custom metrics.
  setting {
    name  = "containerInsights"
    value = "disabled"
  }

  tags = {
    Name = "${local.prefix}-autojudge-cluster"
  }
}

resource "aws_security_group" "host" {
  name        = "${local.prefix}-autojudge-host-sg"
  description = "Dedicated Autojudge hosts with outbound access only."
  vpc_id      = var.vpc_id

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.prefix}-autojudge-host-sg"
  }
}

resource "aws_iam_role" "host" {
  name = "${local.prefix}-autojudge-host-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = {
    Name = "${local.prefix}-autojudge-host-role"
  }
}

resource "aws_iam_role_policy_attachment" "host" {
  role       = aws_iam_role.host.name
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/service-role/AmazonEC2ContainerServiceforEC2Role"
}

resource "aws_iam_instance_profile" "host" {
  name = "${local.prefix}-autojudge-host-instance-profile"
  role = aws_iam_role.host.name

  tags = {
    Name = "${local.prefix}-autojudge-host-instance-profile"
  }
}

resource "aws_launch_template" "this" {
  name_prefix            = "${local.prefix}-autojudge-host-"
  image_id               = var.ami_id
  instance_type          = var.instance_type
  vpc_security_group_ids = [aws_security_group.host.id]

  iam_instance_profile {
    name = aws_iam_instance_profile.host.name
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

  user_data = base64encode(<<-EOF
    #!/bin/bash
    set -eu
    systemctl start docker
    docker image inspect ${jsonencode("forseti-sb-cpp17:${var.sandbox_version}")} >/dev/null
    docker image inspect ${jsonencode("forseti-sb-java21:${var.sandbox_version}")} >/dev/null
    docker image inspect ${jsonencode("forseti-sb-node22:${var.sandbox_version}")} >/dev/null
    docker image inspect ${jsonencode("forseti-sb-python312:${var.sandbox_version}")} >/dev/null
    echo 'ECS_CLUSTER=${aws_ecs_cluster.this.name}' >> /etc/ecs/ecs.config
    echo 'ECS_RESERVED_MEMORY=1024' >> /etc/ecs/ecs.config
  EOF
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
    Name = "${local.prefix}-autojudge-host-launch-template"
  }
}

resource "aws_autoscaling_group" "this" {
  name                  = "${local.prefix}-autojudge-asg"
  min_size              = var.min_count
  max_size              = var.max_count
  desired_capacity      = var.min_count
  vpc_zone_identifier   = var.subnet_ids
  protect_from_scale_in = true

  launch_template {
    id      = aws_launch_template.this.id
    version = tostring(aws_launch_template.this.latest_version)
  }

  instance_refresh {
    strategy = "Rolling"

    preferences {
      min_healthy_percentage       = 0
      scale_in_protected_instances = "Refresh"
    }
  }

  tag {
    key                 = "AmazonECSManaged"
    value               = "true"
    propagate_at_launch = true
  }

  dynamic "tag" {
    for_each = merge(data.aws_default_tags.current.tags, {
      Name = "${local.prefix}-autojudge-asg"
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
  name = "${local.prefix}-autojudge-capacity-provider"

  auto_scaling_group_provider {
    auto_scaling_group_arn         = aws_autoscaling_group.this.arn
    managed_termination_protection = "ENABLED"

    managed_scaling {
      status                    = "ENABLED"
      target_capacity           = 100
      minimum_scaling_step_size = 1
      maximum_scaling_step_size = max(var.max_count, 1)
    }
  }

  tags = {
    Name = "${local.prefix}-autojudge-capacity-provider"
  }
}

resource "aws_ecs_cluster_capacity_providers" "this" {
  cluster_name       = aws_ecs_cluster.this.name
  capacity_providers = [aws_ecs_capacity_provider.this.name]

  default_capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.this.name
    weight            = 1
  }
}

resource "aws_iam_role" "execution" {
  name = "${local.prefix}-autojudge-execution-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = {
    Name = "${local.prefix}-autojudge-execution-role"
  }
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role" "task" {
  name = "${local.prefix}-autojudge-task-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = {
    Name = "${local.prefix}-autojudge-task-role"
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
        Action   = ["s3:GetObject", "s3:PutObject"]
        Resource = "arn:${data.aws_partition.current.partition}:s3:::${var.bucket_name}/attachments/*"
      },
      {
        Effect   = "Allow"
        Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueUrl", "sqs:GetQueueAttributes", "sqs:ChangeMessageVisibility"]
        Resource = var.queue_arns["submission-queue"]
      },
      {
        Effect   = "Allow"
        Action   = ["sqs:SendMessage"]
        Resource = var.queue_arns["submission-judged-queue"]
      }
    ]
  })
}

resource "aws_cloudwatch_log_group" "this" {
  name              = "/ecs/${local.prefix}-autojudge"
  retention_in_days = 30

  tags = {
    Name = "/ecs/${local.prefix}-autojudge"
  }
}

resource "aws_ecs_task_definition" "this" {
  family                   = "${local.prefix}-autojudge-task"
  requires_compatibilities = ["EC2"]
  network_mode             = "bridge"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  volume {
    name      = "docker-sock"
    host_path = "/var/run/docker.sock"
  }

  volume {
    name      = "tmp"
    host_path = "/tmp"
  }

  container_definitions = jsonencode([{
    name      = "autojudge"
    image     = var.image
    essential = true
    cpu       = 512
    memory    = 1024
    environment = [
      { name = "ENV", value = var.environment },
      { name = "VERSION", value = var.sandbox_version },
      { name = "WORKERS", value = tostring(var.workers) },
      { name = "PORT", value = "8081" },
      { name = "AWS_REGION", value = var.region },
      { name = "AWS_S3_BUCKET", value = var.bucket_name },
      { name = "AWS_SQS_SUBMISSION_QUEUE", value = var.queue_urls["submission-queue"] },
      { name = "AWS_SQS_SUBMISSION_JUDGED_QUEUE", value = var.queue_urls["submission-judged-queue"] },
      { name = "OTEL_SDK_DISABLED", value = "false" },
      { name = "OTEL_SERVICE_NAME", value = "autojudge" },
      { name = "OTEL_SERVICE_NAMESPACE", value = "forseti" },
      { name = "OTEL_EXPORTER_OTLP_ENDPOINT", value = var.otlp_endpoint },
      { name = "OTEL_EXPORTER_OTLP_PROTOCOL", value = "http/protobuf" },
      { name = "OTEL_TRACES_EXPORTER", value = "otlp" },
      { name = "OTEL_METRICS_EXPORTER", value = "otlp" },
      { name = "OTEL_LOGS_EXPORTER", value = "otlp" }
    ]
    mountPoints = [
      { sourceVolume = "docker-sock", containerPath = "/var/run/docker.sock", readOnly = false },
      { sourceVolume = "tmp", containerPath = "/tmp", readOnly = false }
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.this.name
        awslogs-region        = var.region
        awslogs-stream-prefix = "autojudge"
      }
    }
    healthCheck = {
      command     = ["CMD-SHELL", "curl -fsS http://localhost:8081/health || exit 1"]
      interval    = 30
      timeout     = 5
      retries     = 3
      startPeriod = 60
    }
  }])

  tags = {
    Name = "${local.prefix}-autojudge-task"
  }
}

resource "aws_ecs_service" "this" {
  name                               = "${local.prefix}-autojudge-service"
  cluster                            = aws_ecs_cluster.this.id
  task_definition                    = aws_ecs_task_definition.this.arn
  desired_count                      = var.min_count
  deployment_minimum_healthy_percent = 0
  deployment_maximum_percent         = 100
  enable_ecs_managed_tags            = true
  propagate_tags                     = "SERVICE"

  capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.this.name
    weight            = 1
  }

  placement_constraints {
    type = "distinctInstance"
  }

  lifecycle {
    ignore_changes = [desired_count]
  }

  depends_on = [
    aws_ecs_cluster_capacity_providers.this,
    aws_iam_role_policy.task,
    aws_iam_role_policy_attachment.execution
  ]

  tags = {
    Name = "${local.prefix}-autojudge-service"
  }
}

resource "aws_appautoscaling_target" "this" {
  service_namespace  = "ecs"
  scalable_dimension = "ecs:service:DesiredCount"
  resource_id        = "service/${aws_ecs_cluster.this.name}/${aws_ecs_service.this.name}"
  min_capacity       = var.min_count
  max_capacity       = var.max_count

  lifecycle {
    precondition {
      condition     = var.max_count >= var.min_count
      error_message = "max_count must be greater than or equal to min_count."
    }
  }

  tags = {
    Name = "${local.prefix}-autojudge-scaling-target"
  }
}

# Container Insights would be needed for the running task count, so the alarm computes the replicas
# needed for the backlog and each step sets that exact count.
resource "aws_appautoscaling_policy" "submission_backlog" {
  name               = "${local.prefix}-autojudge-submission-backlog-scaling"
  policy_type        = "StepScaling"
  service_namespace  = aws_appautoscaling_target.this.service_namespace
  scalable_dimension = aws_appautoscaling_target.this.scalable_dimension
  resource_id        = aws_appautoscaling_target.this.resource_id

  step_scaling_policy_configuration {
    adjustment_type         = "ExactCapacity"
    cooldown                = 60
    metric_aggregation_type = "Maximum"

    dynamic "step_adjustment" {
      for_each = range(1, var.max_count + 1)

      content {
        metric_interval_lower_bound = step_adjustment.value == 1 ? "0" : tostring(step_adjustment.value - 0.5)
        metric_interval_upper_bound = step_adjustment.value == var.max_count ? null : tostring(step_adjustment.value + 0.5)
        scaling_adjustment          = max(step_adjustment.value, var.min_count)
      }
    }
  }
}

resource "aws_appautoscaling_policy" "submission_idle" {
  name               = "${local.prefix}-autojudge-submission-idle-scaling"
  policy_type        = "StepScaling"
  service_namespace  = aws_appautoscaling_target.this.service_namespace
  scalable_dimension = aws_appautoscaling_target.this.scalable_dimension
  resource_id        = aws_appautoscaling_target.this.resource_id

  step_scaling_policy_configuration {
    adjustment_type         = "ExactCapacity"
    cooldown                = 300
    metric_aggregation_type = "Maximum"

    step_adjustment {
      metric_interval_upper_bound = "0"
      scaling_adjustment          = var.min_count
    }
  }
}

resource "aws_cloudwatch_metric_alarm" "submission_backlog" {
  alarm_name          = "${local.prefix}-autojudge-submission-backlog-alarm"
  alarm_description   = "Scales Autojudge to the submission backlog."
  comparison_operator = "GreaterThanThreshold"
  threshold           = 0
  evaluation_periods  = 1
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_appautoscaling_policy.submission_backlog.arn]

  dynamic "metric_query" {
    for_each = local.replica_queries

    content {
      id          = metric_query.value.id
      label       = metric_query.value.label
      expression  = metric_query.value.expression
      return_data = metric_query.value.return_data

      dynamic "metric" {
        for_each = metric_query.value.metric_name == null ? [] : [metric_query.value.metric_name]

        content {
          namespace   = "AWS/SQS"
          metric_name = metric.value
          period      = 60
          stat        = "Maximum"
          dimensions = {
            QueueName = var.queue_names["submission-queue"]
          }
        }
      }
    }
  }

  tags = {
    Name = "${local.prefix}-autojudge-submission-backlog-alarm"
  }
}

resource "aws_cloudwatch_metric_alarm" "submission_idle" {
  alarm_name          = "${local.prefix}-autojudge-submission-idle-alarm"
  alarm_description   = "Scales Autojudge in to the minimum after five minutes without submissions."
  comparison_operator = "LessThanThreshold"
  threshold           = 0.5
  evaluation_periods  = 5
  treat_missing_data  = "breaching"
  alarm_actions       = [aws_appautoscaling_policy.submission_idle.arn]

  dynamic "metric_query" {
    for_each = local.backlog_queries

    content {
      id          = metric_query.value.id
      label       = metric_query.value.label
      expression  = metric_query.value.expression
      return_data = metric_query.value.return_data

      dynamic "metric" {
        for_each = metric_query.value.metric_name == null ? [] : [metric_query.value.metric_name]

        content {
          namespace   = "AWS/SQS"
          metric_name = metric.value
          period      = 60
          stat        = "Maximum"
          dimensions = {
            QueueName = var.queue_names["submission-queue"]
          }
        }
      }
    }
  }

  tags = {
    Name = "${local.prefix}-autojudge-submission-idle-alarm"
  }
}

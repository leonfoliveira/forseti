locals {
  prefix = "${var.environment}-${var.name}"
}

resource "aws_sqs_queue" "submission_dlq" {
  name                       = "${local.prefix}-submission-dlq"
  message_retention_seconds  = 1209600
  visibility_timeout_seconds = 60
  sqs_managed_sse_enabled    = true

  tags = {
    Name = "${local.prefix}-submission-dlq"
  }
}

resource "aws_sqs_queue" "submission_failed" {
  name                       = "${local.prefix}-submission-failed-queue"
  message_retention_seconds  = 345600
  visibility_timeout_seconds = 60
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.submission_dlq.arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${local.prefix}-submission-failed-queue"
  }
}

resource "aws_sqs_queue" "submission" {
  name                       = "${local.prefix}-submission-queue"
  message_retention_seconds  = 345600
  visibility_timeout_seconds = 300
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.submission_failed.arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${local.prefix}-submission-queue"
  }
}

resource "aws_sqs_queue" "submission_judged_dlq" {
  name                       = "${local.prefix}-submission-judged-dlq"
  message_retention_seconds  = 1209600
  visibility_timeout_seconds = 60
  sqs_managed_sse_enabled    = true

  tags = {
    Name = "${local.prefix}-submission-judged-dlq"
  }
}

resource "aws_sqs_queue" "submission_judged" {
  name                       = "${local.prefix}-submission-judged-queue"
  message_retention_seconds  = 345600
  visibility_timeout_seconds = 60
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.submission_judged_dlq.arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${local.prefix}-submission-judged-queue"
  }
}

resource "aws_sqs_queue" "auto_freeze_dlq" {
  name                       = "${local.prefix}-auto-freeze-dlq"
  message_retention_seconds  = 1209600
  visibility_timeout_seconds = 60
  sqs_managed_sse_enabled    = true

  tags = {
    Name = "${local.prefix}-auto-freeze-dlq"
  }
}

resource "aws_sqs_queue" "auto_freeze" {
  name                       = "${local.prefix}-auto-freeze-queue"
  message_retention_seconds  = 345600
  visibility_timeout_seconds = 60
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.auto_freeze_dlq.arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${local.prefix}-auto-freeze-queue"
  }
}

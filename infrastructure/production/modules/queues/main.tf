locals {
  identifier = "${var.app_name}-${var.environment}"
}

# ----------------
# submission-queue
# ----------------
resource "aws_sqs_queue" "submission_queue" {
  name = "${local.identifier}-submission-queue"

  delay_seconds              = 0
  visibility_timeout_seconds = 300
  receive_wait_time_seconds  = 10
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.submission_failed_queue.arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${local.identifier}-submission-queue"
  }
}

resource "aws_sqs_queue" "submission_failed_queue" {
  name = "${local.identifier}-submission-failed-queue"

  delay_seconds              = 0
  visibility_timeout_seconds = 60
  receive_wait_time_seconds  = 10
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.submission_dlq.arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${local.identifier}-submission-failed-queue"
  }
}

resource "aws_sqs_queue" "submission_dlq" {
  name = "${local.identifier}-submission-dlq"

  delay_seconds              = 0
  visibility_timeout_seconds = 60
  receive_wait_time_seconds  = 10
  sqs_managed_sse_enabled    = true

  tags = {
    Name = "${local.identifier}-submission-dlq"
  }
}

# -----------------------
# submission-judged-queue
# -----------------------
resource "aws_sqs_queue" "submission_judged_queue" {
  name = "${local.identifier}-submission-judged-queue"

  delay_seconds              = 0
  visibility_timeout_seconds = 60
  receive_wait_time_seconds  = 10
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.submission_judged_dlq.arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${local.identifier}-submission-judged-queue"
  }
}

resource "aws_sqs_queue" "submission_judged_dlq" {
  name = "${local.identifier}-submission-judged-dlq"

  delay_seconds              = 0
  visibility_timeout_seconds = 60
  receive_wait_time_seconds  = 10
  sqs_managed_sse_enabled    = true

  tags = {
    Name = "${local.identifier}-submission-judged-dlq"
  }
}

# -----------------
# auto-freeze-queue
# -----------------
resource "aws_sqs_queue" "auto_freeze_queue" {
  name = "${local.identifier}-auto-freeze-queue"

  delay_seconds              = 0
  visibility_timeout_seconds = 60
  receive_wait_time_seconds  = 10
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.auto_freeze_dlq.arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${local.identifier}-auto-freeze-queue"
  }
}

resource "aws_sqs_queue" "auto_freeze_dlq" {
  name = "${local.identifier}-auto-freeze-dlq"

  delay_seconds              = 0
  visibility_timeout_seconds = 60
  receive_wait_time_seconds  = 10
  sqs_managed_sse_enabled    = true

  tags = {
    Name = "${local.identifier}-auto-freeze-dlq"
  }
}

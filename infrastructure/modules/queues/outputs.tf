output "queue_names" {
  description = "Queue names keyed by their logical names."
  value = {
    "submission-queue"        = aws_sqs_queue.submission.name
    "submission-failed-queue" = aws_sqs_queue.submission_failed.name
    "submission-dlq"          = aws_sqs_queue.submission_dlq.name
    "submission-judged-queue" = aws_sqs_queue.submission_judged.name
    "submission-judged-dlq"   = aws_sqs_queue.submission_judged_dlq.name
    "auto-freeze-queue"       = aws_sqs_queue.auto_freeze.name
    "auto-freeze-dlq"         = aws_sqs_queue.auto_freeze_dlq.name
  }
}

output "queue_urls" {
  description = "Queue URLs keyed by their logical names."
  value = {
    "submission-queue"        = aws_sqs_queue.submission.url
    "submission-failed-queue" = aws_sqs_queue.submission_failed.url
    "submission-dlq"          = aws_sqs_queue.submission_dlq.url
    "submission-judged-queue" = aws_sqs_queue.submission_judged.url
    "submission-judged-dlq"   = aws_sqs_queue.submission_judged_dlq.url
    "auto-freeze-queue"       = aws_sqs_queue.auto_freeze.url
    "auto-freeze-dlq"         = aws_sqs_queue.auto_freeze_dlq.url
  }
}

output "queue_arns" {
  description = "Queue ARNs keyed by their logical names."
  value = {
    "submission-queue"        = aws_sqs_queue.submission.arn
    "submission-failed-queue" = aws_sqs_queue.submission_failed.arn
    "submission-dlq"          = aws_sqs_queue.submission_dlq.arn
    "submission-judged-queue" = aws_sqs_queue.submission_judged.arn
    "submission-judged-dlq"   = aws_sqs_queue.submission_judged_dlq.arn
    "auto-freeze-queue"       = aws_sqs_queue.auto_freeze.arn
    "auto-freeze-dlq"         = aws_sqs_queue.auto_freeze_dlq.arn
  }
}

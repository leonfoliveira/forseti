output "submission_queue_url" {
  value       = module.queues.submission_queue_url
  description = "The URL of the submission queue"
}

output "submission_queue_arn" {
  value       = module.queues.submission_queue_arn
  description = "The ARN of the submission queue"
}

output "submission_failed_queue_url" {
  value       = module.queues.submission_failed_queue_url
  description = "The URL of the submission failed queue"
}

output "submission_failed_queue_arn" {
  value       = module.queues.submission_failed_queue_arn
  description = "The ARN of the submission failed queue"
}

output "submission_judged_queue_url" {
  value       = module.queues.submission_judged_queue_url
  description = "The URL of the submission judged queue"
}

output "submission_judged_queue_arn" {
  value       = module.queues.submission_judged_queue_arn
  description = "The ARN of the submission judged queue"
}

output "auto_freeze_queue_url" {
  value       = module.queues.auto_freeze_queue_url
  description = "The URL of the auto freeze queue"
}

output "auto_freeze_queue_arn" {
  value       = module.queues.auto_freeze_queue_arn
  description = "The ARN of the auto freeze queue"
}

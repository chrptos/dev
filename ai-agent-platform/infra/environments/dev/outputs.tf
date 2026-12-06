output "image_repository" {
  description = "イメージを push する先（例: <これ>/slack-gateway:<tag>）"
  value       = module.artifact_registry.repository_url
}

output "slack_request_url" {
  description = "Slack アプリのマニフェストの request_url に設定する URL"
  value       = var.services_enabled ? "${module.receiver[0].uri}/slack/events" : null
}

output "receiver_service" {
  value = var.services_enabled ? module.receiver[0].name : null
}

output "worker_service" {
  value = var.services_enabled ? module.worker[0].name : null
}

output "secret_ids" {
  description = "値を gcloud で登録するシークレット"
  value = {
    slack_bot_token      = module.slack_bot_token.secret_id
    slack_signing_secret = module.slack_signing_secret.secret_id
  }
}

output "dead_letter_subscription" {
  description = "処理に失敗し続けたジョブが溜まる購読"
  value       = var.services_enabled ? module.jobs[0].dead_letter_subscription_name : null
}

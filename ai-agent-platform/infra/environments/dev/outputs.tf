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

output "github_actions_secrets" {
  description = "GitHub の Actions secrets に登録する値（プロジェクト ID を含むので、公開リポジトリのログで伏せ字になる secrets に入れる）"
  sensitive   = true
  value = var.github_repository == null ? null : {
    AI_AGENT_PROJECT_ID    = var.project_id
    AI_AGENT_WIF_PROVIDER  = module.github_wif[0].provider_name
    AI_AGENT_DEPLOYER_SA   = module.github_wif[0].deployer_email
    AI_AGENT_AR_REPOSITORY = module.artifact_registry.repository_url
  }
}

output "github_actions_variables" {
  description = "GitHub の Actions variables に登録する値（プロジェクト ID を含まないもの）"
  value = var.github_repository == null ? null : {
    AI_AGENT_DEPLOY_ENABLED   = "true"
    AI_AGENT_REGION           = var.region
    AI_AGENT_RECEIVER_SERVICE = "${var.name}-receiver"
    AI_AGENT_WORKER_SERVICE   = "${var.name}-worker"
  }
}

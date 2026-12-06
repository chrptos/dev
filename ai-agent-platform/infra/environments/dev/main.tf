# dev 環境：Slack の @メンションを受ける受付とワーカー（段階 0）。構成は docs/design.md 3 章、ADR 0001。
#
#   Slack ──> 受付（Cloud Run・公開）──> Pub/Sub ──push──> ワーカー（Cloud Run・非公開）──> Gemini
#                 │                                          │
#                 └──────────── Firestore / Secret Manager ──┘

locals {
  topic_name = "${var.name}-mention-jobs"

  # Firestore の TTL ポリシー（各コレクションの expireAt を過ぎたら消す）。保持期間は design.md 8 章
  ttl_fields = {
    slack_event = "expireAt"
    run         = "expireAt"
    thread      = "expireAt"
    usage       = "expireAt"
  }
}

module "project_services" {
  source     = "../../modules/project_services"
  project_id = var.project_id
  services = [
    "aiplatform.googleapis.com",
    "artifactregistry.googleapis.com",
    "billingbudgets.googleapis.com",
    "firestore.googleapis.com",
    "iam.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "pubsub.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
  ]
}

# ---------------------------------------------------------------------------
# サービスアカウントと権限（必要最小限。design.md 6.2）
# ---------------------------------------------------------------------------

resource "google_service_account" "receiver" {
  account_id   = "${var.name}-receiver"
  display_name = "Slack receiver (Cloud Run)"
  depends_on   = [module.project_services]
}

resource "google_service_account" "worker" {
  account_id   = "${var.name}-worker"
  display_name = "Slack worker (Cloud Run)"
  depends_on   = [module.project_services]
}

# Pub/Sub の push に付ける OIDC トークンのサービスアカウント。ワーカーを呼ぶ権限だけを持つ
resource "google_service_account" "pubsub_push" {
  account_id   = "${var.name}-pubsub-push"
  display_name = "Pub/Sub push to the worker"
  depends_on   = [module.project_services]
}

resource "google_project_iam_member" "receiver" {
  for_each = toset([
    "roles/datastore.user", # slack_event・usage の読み書き
  ])

  project = var.project_id
  role    = each.value
  member  = google_service_account.receiver.member
}

resource "google_project_iam_member" "worker" {
  for_each = toset([
    "roles/datastore.user",  # run・thread の読み書き
    "roles/aiplatform.user", # Gemini の呼び出し
  ])

  project = var.project_id
  role    = each.value
  member  = google_service_account.worker.member
}

# ---------------------------------------------------------------------------
# データとシークレット
# ---------------------------------------------------------------------------

module "artifact_registry" {
  source        = "../../modules/artifact_registry"
  project_id    = var.project_id
  region        = var.region
  repository_id = var.name
  description   = "ai-agent-platform のコンテナイメージ"
  depends_on    = [module.project_services]
}

module "firestore" {
  source            = "../../modules/firestore"
  project_id        = var.project_id
  location          = var.firestore_location
  delete_protection = var.deletion_protection
  ttl_fields        = local.ttl_fields
  depends_on        = [module.project_services]
}

# シークレットは入れ物だけを作る。値は gcloud で登録する（tfstate に値を残さないため）
module "slack_bot_token" {
  source     = "../../modules/secret"
  project_id = var.project_id
  secret_id  = "${var.name}-slack-bot-token"
  accessors = {
    receiver = google_service_account.receiver.member
    worker   = google_service_account.worker.member
  }
  depends_on = [module.project_services]
}

module "slack_signing_secret" {
  source     = "../../modules/secret"
  project_id = var.project_id
  secret_id  = "${var.name}-slack-signing-secret"
  accessors = {
    receiver = google_service_account.receiver.member
  }
  depends_on = [module.project_services]
}

# ---------------------------------------------------------------------------
# Cloud Run と Pub/Sub（services_enabled = true のときだけ作る）
# ---------------------------------------------------------------------------

module "worker" {
  count  = var.services_enabled ? 1 : 0
  source = "../../modules/cloudrun_service"

  project_id            = var.project_id
  region                = var.region
  name                  = "${var.name}-worker"
  service_account_email = google_service_account.worker.email
  timeout_seconds       = 600 # 1 回の実行の上限（design.md 7 章）
  min_instances         = 0
  max_instances         = 3
  deletion_protection   = var.deletion_protection

  env = {
    APP_ROLE              = "worker"
    GOOGLE_CLOUD_PROJECT  = var.project_id
    GOOGLE_CLOUD_LOCATION = var.gemini_location
    GEMINI_MODEL          = var.gemini_model
    MAX_DELIVERY_ATTEMPTS = tostring(var.max_delivery_attempts)
    LOG_LEVEL             = var.log_level
  }
  secret_env = {
    SLACK_BOT_TOKEN = module.slack_bot_token.secret_id
  }

  # 呼べるのは Pub/Sub の push だけ（未認証の呼び出しは許可しない）
  invokers = {
    pubsub_push = google_service_account.pubsub_push.member
  }

  depends_on = [google_project_iam_member.worker, module.slack_bot_token]
}

module "receiver" {
  count  = var.services_enabled ? 1 : 0
  source = "../../modules/cloudrun_service"

  project_id            = var.project_id
  region                = var.region
  name                  = "${var.name}-receiver"
  service_account_email = google_service_account.receiver.email
  timeout_seconds       = 30
  min_instances         = 1 # Slack の 3 秒の応答期限に間に合わせるため、常に 1 台起こしておく
  max_instances         = 3
  deletion_protection   = var.deletion_protection

  # Slack から直接呼ばれるので公開する。リクエストはアプリで Slack の署名を検証する
  allow_unauthenticated = true

  env = {
    APP_ROLE             = "receiver"
    GOOGLE_CLOUD_PROJECT = var.project_id
    PUBSUB_TOPIC         = local.topic_name
    LOG_LEVEL            = var.log_level
    # 不正なリクエスト対策（design.md 6.2）
    ALLOWED_TEAM_IDS     = join(",", var.allowed_slack_team_ids)
    DAILY_LIMIT_PER_USER = tostring(var.daily_limit_per_user)
    LIMIT_TIMEZONE       = var.limit_timezone
  }
  secret_env = {
    SLACK_BOT_TOKEN      = module.slack_bot_token.secret_id
    SLACK_SIGNING_SECRET = module.slack_signing_secret.secret_id
  }

  depends_on = [google_project_iam_member.receiver, module.slack_bot_token, module.slack_signing_secret]
}

module "jobs" {
  count  = var.services_enabled ? 1 : 0
  source = "../../modules/pubsub_push"

  project_id                 = var.project_id
  topic_name                 = local.topic_name
  push_endpoint              = "${module.worker[0].uri}/pubsub"
  push_audience              = module.worker[0].uri
  push_service_account_email = google_service_account.pubsub_push.email
  max_delivery_attempts      = var.max_delivery_attempts

  publishers = {
    receiver = google_service_account.receiver.member
  }

  depends_on = [module.project_services]
}

# ---------------------------------------------------------------------------
# 監視と予算アラート（不正なリクエストや使いすぎに早く気づくため。design.md 6.2）
# ---------------------------------------------------------------------------

# 通知先のメールアドレスは terraform.tfvars で渡す（パブリックリポジトリに載せない）
resource "google_monitoring_notification_channel" "email" {
  count = var.alert_email == null ? 0 : 1

  display_name = "${var.name} alerts"
  type         = "email"
  labels = {
    email_address = var.alert_email
  }
  depends_on = [module.project_services]
}

locals {
  notification_channel_ids = google_monitoring_notification_channel.email[*].id
}

# 受付が Slack の署名の検証で断ったリクエスト（401）が急に増えたら通知する
module "receiver_auth_failures" {
  source     = "../../modules/log_alert"
  project_id = var.project_id

  metric_name   = "${var.name}-receiver-auth-failures"
  description   = "受付が Slack の署名の検証で断ったリクエスト（HTTP 401）の件数"
  resource_type = "cloud_run_revision"
  log_filter    = <<-EOT
    log_id("run.googleapis.com/requests")
    resource.type="cloud_run_revision"
    resource.labels.service_name="${var.name}-receiver"
    httpRequest.status=401
  EOT

  alert_name               = "${var.name}: 受付への不正なリクエストが多い"
  threshold                = var.auth_failure_alert_threshold
  alignment_period_seconds = 300
  notification_channel_ids = local.notification_channel_ids
  documentation            = <<-EOT
    受付（${var.name}-receiver）で、Slack の署名の検証に失敗したリクエストが 5 分で ${var.auth_failure_alert_threshold} 件を超えました。
    Slack 以外から大量にリクエストが送られている可能性があります。
    Cloud Run のリクエストログで送信元を確かめ、続くようなら Cloud Armor の導入を検討してください（infra/README.md）。
  EOT

  depends_on = [module.project_services]
}

# 月の予算（billing_account_id を指定したときだけ作る）
module "budget" {
  count  = var.billing_account_id == null ? 0 : 1
  source = "../../modules/budget"

  providers = {
    google = google.billing
  }

  project_id               = var.project_id
  billing_account_id       = var.billing_account_id
  display_name             = "${var.name} (${var.project_id})"
  monthly_amount           = var.monthly_budget_amount
  currency_code            = var.budget_currency
  notification_channel_ids = local.notification_channel_ids

  depends_on = [module.project_services]
}

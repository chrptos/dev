# ジョブのトピックと、Cloud Run に push する購読（デッドレター付き）。ADR 0001
data "google_project" "this" {
  project_id = var.project_id
}

locals {
  # Pub/Sub のサービスエージェント。デッドレターへの転送に使う
  pubsub_agent = "serviceAccount:service-${data.google_project.this.number}@gcp-sa-pubsub.iam.gserviceaccount.com"
}

resource "google_pubsub_topic" "jobs" {
  project = var.project_id
  name    = var.topic_name
}

resource "google_pubsub_topic" "dead_letter" {
  project = var.project_id
  name    = "${var.topic_name}-dead-letter"
}

# デッドレターに落ちたメッセージを確認するための pull 購読
resource "google_pubsub_subscription" "dead_letter" {
  project = var.project_id
  name    = "${var.topic_name}-dead-letter"
  topic   = google_pubsub_topic.dead_letter.id

  message_retention_duration = "604800s" # 7 日
  expiration_policy {
    ttl = ""
  }
}

resource "google_pubsub_subscription" "push" {
  project = var.project_id
  name    = "${var.topic_name}-push"
  topic   = google_pubsub_topic.jobs.id

  # ワーカーの 1 回の処理の上限（10 分）に合わせる。push の確認応答期限の最大値
  ack_deadline_seconds       = 600
  message_retention_duration = "86400s" # 1 日

  push_config {
    push_endpoint = var.push_endpoint
    oidc_token {
      service_account_email = var.push_service_account_email
      audience              = var.push_audience
    }
  }

  retry_policy {
    minimum_backoff = "10s"
    maximum_backoff = "600s"
  }

  # 最大配信回数を超えたらデッドレターへ。ワーカーの MAX_DELIVERY_ATTEMPTS と同じ値にする
  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.dead_letter.id
    max_delivery_attempts = var.max_delivery_attempts
  }

  expiration_policy {
    ttl = ""
  }
}

# デッドレターへの転送に必要な権限を Pub/Sub のサービスエージェントに付ける
resource "google_pubsub_topic_iam_member" "agent_publish_dead_letter" {
  project = var.project_id
  topic   = google_pubsub_topic.dead_letter.name
  role    = "roles/pubsub.publisher"
  member  = local.pubsub_agent
}

resource "google_pubsub_subscription_iam_member" "agent_ack_push" {
  project      = var.project_id
  subscription = google_pubsub_subscription.push.name
  role         = "roles/pubsub.subscriber"
  member       = local.pubsub_agent
}

# トピックに publish できるメンバー（受付）
resource "google_pubsub_topic_iam_member" "publisher" {
  for_each = var.publishers

  project = var.project_id
  topic   = google_pubsub_topic.jobs.name
  role    = "roles/pubsub.publisher"
  member  = each.value
}

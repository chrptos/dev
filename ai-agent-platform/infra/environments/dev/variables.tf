variable "project_id" {
  description = "Google Cloud のプロジェクト ID"
  type        = string
}

variable "region" {
  description = "Cloud Run と Artifact Registry のリージョン"
  type        = string
  default     = "asia-northeast1"
}

variable "firestore_location" {
  description = "Firestore のロケーション。作成後は変えられない"
  type        = string
  default     = "asia-northeast1"
}

variable "name" {
  description = "リソース名の接頭辞"
  type        = string
  default     = "agent"
}

variable "services_enabled" {
  description = <<-EOT
    Cloud Run（受付・ワーカー）と Pub/Sub の購読を作るか。
    Cloud Run はシークレットの値が登録済みでないと作れないため、
    1 回目は false で apply してシークレットの値を登録し、2 回目に true にする（infra/README.md）。
  EOT
  type        = bool
  default     = false
}

variable "gemini_model" {
  description = "ワーカーが使う Gemini のモデル名（Flash 系の実装時点の最新版）"
  type        = string
}

variable "gemini_location" {
  description = "Gemini を呼ぶロケーション"
  type        = string
  default     = "global"
}

variable "max_delivery_attempts" {
  description = "Pub/Sub の最大配信回数。ワーカーの MAX_DELIVERY_ATTEMPTS とデッドレターの設定の両方に使う"
  type        = number
  default     = 5
}

variable "log_level" {
  type    = string
  default = "info"
}

variable "deletion_protection" {
  description = "Cloud Run と Firestore の削除保護"
  type        = bool
  default     = true
}

# ---------------------------------------------------------------------------
# 不正なリクエスト対策
# ---------------------------------------------------------------------------

variable "allowed_slack_team_ids" {
  description = "イベントを受け付ける Slack のワークスペースの team_id。これ以外からのイベントは無視する"
  type        = list(string)

  validation {
    condition     = length(var.allowed_slack_team_ids) > 0
    error_message = "allowed_slack_team_ids に 1 つ以上の team_id を指定する"
  }
}

variable "daily_limit_per_user" {
  description = "1 人あたりの 1 日の実行回数の上限"
  type        = number
  default     = 50
}

variable "limit_timezone" {
  description = "実行回数の「1 日」を区切るタイムゾーン"
  type        = string
  default     = "Asia/Tokyo"
}

# ---------------------------------------------------------------------------
# 監視と予算アラート
# ---------------------------------------------------------------------------

variable "alert_email" {
  description = "アラートの通知先のメールアドレス。null なら通知チャンネルを作らない（アラートはコンソールにだけ出る）"
  type        = string
  default     = null
}

variable "auth_failure_alert_threshold" {
  description = "受付が署名の検証で断ったリクエストが、5 分でこの件数を超えたら通知する"
  type        = number
  default     = 100
}

variable "billing_account_id" {
  description = "請求先アカウントの ID。null なら予算アラートを作らない（作るには請求先アカウントの権限が要る）"
  type        = string
  default     = null
}

variable "monthly_budget_amount" {
  description = "月の予算の金額（budget_currency の単位）"
  type        = number
  default     = 5000
}

variable "budget_currency" {
  description = "予算の通貨。請求先アカウントの通貨と同じにする"
  type        = string
  default     = "JPY"
}

# ---------------------------------------------------------------------------
# GitHub Actions からのデプロイ
# ---------------------------------------------------------------------------

variable "github_repository" {
  description = "デプロイを許可する GitHub のリポジトリ（owner/name）。null なら Workload Identity 連携とデプロイ用のサービスアカウントを作らない"
  type        = string
  default     = null
}

variable "github_deploy_ref" {
  description = "デプロイを許可するブランチ"
  type        = string
  default     = "refs/heads/main"
}

# ---------------------------------------------------------------------------
# 社内 Q&A（段階 1）
# ---------------------------------------------------------------------------

variable "rag_corpus" {
  description = "RAG Engine のコーパスのリソース名（projects/…/locations/…/ragCorpora/…）。null ならワーカーは段階 0 の要約で応答する"
  type        = string
  default     = null

  validation {
    condition     = var.rag_corpus == null || can(regex("^projects/[^/]+/locations/[^/]+/ragCorpora/[^/]+$", var.rag_corpus))
    error_message = "rag_corpus はコーパスのリソース名（projects/…/locations/…/ragCorpora/…）にする"
  }
}

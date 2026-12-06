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

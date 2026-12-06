variable "project_id" {
  type = string
}

variable "project_number" {
  description = "プロジェクト番号（Pub/Sub のサービスエージェントの名前に使う）。呼び出し側で data.google_project から渡す"
  type        = string
}

variable "topic_name" {
  description = "ジョブのトピック名。購読とデッドレターの名前もこれをもとに付ける"
  type        = string
}

variable "push_endpoint" {
  description = "push 先の URL（例: https://worker-xxx.run.app/pubsub）"
  type        = string
}

variable "push_audience" {
  description = "OIDC トークンの audience。Cloud Run のサービスの URL"
  type        = string
}

variable "push_service_account_email" {
  description = "push のリクエストに付ける OIDC トークンのサービスアカウント。push 先の Cloud Run の起動元権限を持たせる"
  type        = string
}

variable "max_delivery_attempts" {
  description = "最大配信回数（5〜100）"
  type        = number
  default     = 5

  validation {
    condition     = var.max_delivery_attempts >= 5 && var.max_delivery_attempts <= 100
    error_message = "max_delivery_attempts は 5〜100 にする（Pub/Sub の制約）"
  }
}

variable "publishers" {
  description = "トピックに publish できるメンバー（名前 => メンバー）。キーは apply 前に決まる固定の名前にする"
  type        = map(string)
  default     = {}
}

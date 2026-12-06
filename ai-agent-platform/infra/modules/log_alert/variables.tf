variable "project_id" {
  type = string
}

variable "metric_name" {
  description = "ログベースの指標の名前"
  type        = string
}

variable "description" {
  type    = string
  default = ""
}

variable "log_filter" {
  description = "数えるログの条件（Logging のクエリ言語）"
  type        = string
}

variable "resource_type" {
  description = "ログのリソースの種類（例: cloud_run_revision）"
  type        = string
}

variable "alert_name" {
  type = string
}

variable "threshold" {
  description = "この件数を超えたら通知する"
  type        = number
}

variable "alignment_period_seconds" {
  description = "件数を数える時間の幅（秒）"
  type        = number
  default     = 300
}

variable "notification_channel_ids" {
  description = "通知先（Cloud Monitoring の通知チャンネルの ID）"
  type        = list(string)
  default     = []
}

variable "documentation" {
  description = "通知に付ける説明（何が起きていて、何を確かめればよいか）"
  type        = string
  default     = ""
}

variable "project_number" {
  description = "予算の対象にするプロジェクトの番号。呼び出し側で data.google_project から渡す"
  type        = string
}

variable "billing_account_id" {
  description = "プロジェクトの請求先アカウントの ID（XXXXXX-XXXXXX-XXXXXX）"
  type        = string
}

variable "display_name" {
  type = string
}

variable "monthly_amount" {
  description = "月の予算の金額（currency_code の単位）"
  type        = number
}

variable "currency_code" {
  description = "通貨。請求先アカウントの通貨と同じにする（例: JPY）"
  type        = string
  default     = "JPY"
}

variable "threshold_percents" {
  description = "通知する閾値（予算に対する割合）"
  type        = list(number)
  default     = [0.5, 0.9, 1.0]
}

variable "notification_channel_ids" {
  description = "通知先（Cloud Monitoring の通知チャンネルの ID）"
  type        = list(string)
  default     = []
}

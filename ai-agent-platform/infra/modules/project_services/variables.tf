variable "project_id" {
  description = "API を有効にするプロジェクト"
  type        = string
}

variable "services" {
  description = "有効にする API（例: run.googleapis.com）"
  type        = list(string)
}

variable "project_id" {
  type = string
}

variable "secret_id" {
  description = "シークレットの名前"
  type        = string
}

variable "accessors" {
  description = "値を読めるメンバー（名前 => serviceAccount:xxx@yyy.iam.gserviceaccount.com）。キーは apply 前に決まる固定の名前にする"
  type        = map(string)
  default     = {}
}

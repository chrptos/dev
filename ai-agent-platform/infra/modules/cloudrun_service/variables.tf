variable "project_id" {
  type = string
}

variable "region" {
  type = string
}

variable "name" {
  description = "サービス名"
  type        = string
}

variable "service_account_email" {
  description = "サービスの実行に使うサービスアカウント"
  type        = string
}

variable "placeholder_image" {
  description = "初回の作成に使うイメージ。以降のイメージの更新は Terraform では行わない"
  type        = string
  default     = "us-docker.pkg.dev/cloudrun/container/hello"
}

variable "env" {
  description = "環境変数（名前 => 値）。シークレットはここに入れない"
  type        = map(string)
  default     = {}
}

variable "secret_env" {
  description = "Secret Manager から読む環境変数（名前 => シークレット ID）"
  type        = map(string)
  default     = {}
}

variable "min_instances" {
  type    = number
  default = 0
}

variable "max_instances" {
  type    = number
  default = 2
}

variable "timeout_seconds" {
  description = "リクエストのタイムアウト（秒）"
  type        = number
  default     = 60
}

variable "cpu" {
  type    = string
  default = "1"
}

variable "memory" {
  type    = string
  default = "512Mi"
}

variable "allow_unauthenticated" {
  description = "未認証の呼び出しを許可するか。インターネットから直接呼ばれるサービスだけ true にする"
  type        = bool
  default     = false
}

variable "invokers" {
  description = "呼び出しを許可するメンバー（名前 => メンバー）。キーは apply 前に決まる固定の名前にする"
  type        = map(string)
  default     = {}
}

variable "deletion_protection" {
  type    = bool
  default = true
}

variable "developers" {
  description = "デプロイを許可するメンバー（名前 => メンバー）。キーは apply 前に決まる固定の名前にする"
  type        = map(string)
  default     = {}
}

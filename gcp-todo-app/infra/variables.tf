variable "project_id" {
  description = "デプロイ先の Google Cloud プロジェクト ID"
  type        = string
}

variable "region" {
  description = "リージョン"
  type        = string
  default     = "asia-northeast1"
}

variable "name" {
  description = "リソース名のプレフィックス"
  type        = string
  default     = "gcp-todo"
}

variable "github_repository" {
  description = "Workload Identity 連携を許可する GitHub リポジトリ（owner/repo）"
  type        = string
}

variable "github_deploy_ref" {
  description = "デプロイを許可する Git ref"
  type        = string
  default     = "refs/heads/main"
}

variable "iap_enabled" {
  description = "Cloud Run サービスで IAP を有効にするか"
  type        = bool
  default     = true
}

variable "iap_members" {
  description = "IAP 経由でアクセスを許可するプリンシパル（例: user:alice@example.com, group:dev@example.com）"
  type        = list(string)
  default     = []
}

variable "db_tier" {
  description = "Cloud SQL のマシンタイプ（検証用なので最小構成）"
  type        = string
  default     = "db-f1-micro"
}

variable "deletion_protection" {
  description = "Cloud SQL / Cloud Run の削除保護。検証環境なのでデフォルトは false"
  type        = bool
  default     = false
}

variable "subnet_cidr" {
  description = "Cloud Run の Direct VPC egress 用サブネット"
  type        = string
  default     = "10.10.0.0/24"
}

variable "db_owner_password_version" {
  description = "値を上げると todo_owner のパスワードを再生成してローテーションする"
  type        = number
  default     = 1
}

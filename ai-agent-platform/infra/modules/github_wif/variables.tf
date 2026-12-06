variable "project_id" {
  type = string
}

variable "pool_id" {
  description = "Workload Identity プールの ID。削除してから 30 日は同じ ID を使えない"
  type        = string
}

variable "github_repository" {
  description = "デプロイを許可する GitHub のリポジトリ（owner/name）"
  type        = string
}

variable "deploy_ref" {
  description = "デプロイを許可するブランチ"
  type        = string
  default     = "refs/heads/main"
}

variable "deployer_account_id" {
  description = "デプロイ用のサービスアカウントの ID"
  type        = string
}

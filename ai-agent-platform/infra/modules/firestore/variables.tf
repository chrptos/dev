variable "project_id" {
  type = string
}

variable "location" {
  description = "Firestore のロケーション（例: asia-northeast1）。作成後は変えられない"
  type        = string
}

variable "database_id" {
  description = "データベース ID。アプリは既定のデータベースを使うので通常は (default)"
  type        = string
  default     = "(default)"
}

variable "delete_protection" {
  description = "削除保護を有効にするか"
  type        = bool
  default     = true
}

variable "ttl_fields" {
  description = "TTL ポリシーを設定するコレクションとフィールド（コレクション名 => フィールド名）"
  type        = map(string)
  default     = {}
}

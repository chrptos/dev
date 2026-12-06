variable "project_id" {
  type = string
}

variable "region" {
  type = string
}

variable "repository_id" {
  description = "リポジトリ名"
  type        = string
}

variable "description" {
  type    = string
  default = ""
}

variable "keep_count" {
  description = "削除せずに残す最新のイメージの数"
  type        = number
  default     = 10
}

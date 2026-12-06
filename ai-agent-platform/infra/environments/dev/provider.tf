terraform {
  required_version = ">= 1.11"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# 予算（Billing Budgets API）用。利用者の認証情報（gcloud auth application-default login）で呼ぶときは、
# API の利用量を数えるプロジェクトを明示する必要があるため、別の設定にしている
provider "google" {
  alias                 = "billing"
  project               = var.project_id
  region                = var.region
  user_project_override = true
  billing_project       = var.project_id
}

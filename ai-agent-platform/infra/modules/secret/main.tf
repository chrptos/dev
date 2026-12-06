# Secret Manager のシークレットの「入れ物」だけを作る。
# 値（バージョン）は Terraform で作らない。Terraform で作ると値が tfstate に平文で残るため。
# 値は gcloud secrets versions add で人が登録する（infra/README.md）。
resource "google_secret_manager_secret" "this" {
  project   = var.project_id
  secret_id = var.secret_id

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_iam_member" "accessor" {
  for_each = var.accessors

  project   = var.project_id
  secret_id = google_secret_manager_secret.this.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = each.value
}

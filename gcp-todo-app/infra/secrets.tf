resource "google_secret_manager_secret" "db_owner_password" {
  secret_id = "${var.name}-db-owner-password"

  replication {
    auto {}
  }

  depends_on = [google_project_service.this]
}

resource "google_secret_manager_secret_version" "db_owner_password" {
  secret                 = google_secret_manager_secret.db_owner_password.id
  secret_data_wo         = ephemeral.random_password.db_owner.result
  secret_data_wo_version = var.db_owner_password_version
}

resource "google_secret_manager_secret_iam_member" "migrator" {
  secret_id = google_secret_manager_secret.db_owner_password.id
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.migrator.member
}

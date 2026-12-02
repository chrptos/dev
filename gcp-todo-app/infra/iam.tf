# Cloud Run サービス（Next.js）の実行 SA
resource "google_service_account" "app" {
  account_id   = "${var.name}-app"
  display_name = "gcp-todo app (Cloud Run service)"
}

# マイグレーション（Cloud Run Jobs）の実行 SA
resource "google_service_account" "migrator" {
  account_id   = "${var.name}-migrator"
  display_name = "gcp-todo migrator (Cloud Run job)"
}

# GitHub Actions からデプロイする SA
resource "google_service_account" "deployer" {
  account_id   = "${var.name}-deployer"
  display_name = "gcp-todo deployer (GitHub Actions)"
}

resource "google_project_iam_member" "app" {
  for_each = toset([
    "roles/cloudsql.client",
    "roles/cloudsql.instanceUser",
  ])

  project = var.project_id
  role    = each.value
  member  = google_service_account.app.member
}

resource "google_project_iam_member" "migrator" {
  for_each = toset([
    "roles/cloudsql.client",
  ])

  project = var.project_id
  role    = each.value
  member  = google_service_account.migrator.member
}

resource "google_project_iam_member" "deployer" {
  for_each = toset([
    "roles/run.developer",
  ])

  project = var.project_id
  role    = each.value
  member  = google_service_account.deployer.member
}

# デプロイ時に実行 SA を指定できるようにする
resource "google_service_account_iam_member" "deployer_act_as" {
  for_each = {
    app      = google_service_account.app.name
    migrator = google_service_account.migrator.name
  }

  service_account_id = each.value
  role               = "roles/iam.serviceAccountUser"
  member             = google_service_account.deployer.member
}

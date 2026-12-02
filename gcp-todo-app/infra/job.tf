# マイグレーションを流す Cloud Run Job。GitHub Actions がイメージを差し替えて実行する
resource "google_cloud_run_v2_job" "migrate" {
  name                = "${var.name}-migrate"
  location            = var.region
  deletion_protection = var.deletion_protection

  template {
    task_count = 1

    template {
      service_account = google_service_account.migrator.email
      max_retries     = 0
      timeout         = "600s"

      vpc_access {
        egress = "PRIVATE_RANGES_ONLY"
        network_interfaces {
          network    = google_compute_network.this.id
          subnetwork = google_compute_subnetwork.run.id
        }
      }

      containers {
        image = local.placeholder_image

        dynamic "env" {
          for_each = merge(local.db_env, {
            DB_USER     = google_sql_user.owner.name
            APP_DB_USER = local.app_db_user
          })
          content {
            name  = env.key
            value = env.value
          }
        }

        env {
          name = "DB_PASSWORD"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.db_owner_password.secret_id
              version = "latest"
            }
          }
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [
      template[0].template[0].containers[0].image,
      client,
      client_version,
    ]
  }

  depends_on = [
    google_project_iam_member.migrator,
    google_secret_manager_secret_iam_member.migrator,
    google_secret_manager_secret_version.db_owner_password,
  ]
}

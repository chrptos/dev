locals {
  # 初回はプレースホルダーのイメージで作成し、以降のイメージ更新は GitHub Actions が行う
  placeholder_image = "us-docker.pkg.dev/cloudrun/container/hello"

  db_env = {
    INSTANCE_CONNECTION_NAME = google_sql_database_instance.this.connection_name
    DB_IP_TYPE               = "PRIVATE"
    DB_NAME                  = google_sql_database.todo.name
  }
}

resource "google_cloud_run_v2_service" "app" {
  name                = var.name
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = var.deletion_protection

  # Cloud Run の IAP 直接統合（ロードバランサ不要）
  iap_enabled  = var.iap_enabled
  launch_stage = "BETA"

  template {
    service_account = google_service_account.app.email

    scaling {
      min_instance_count = 0
      max_instance_count = 2
    }

    # Direct VPC egress でプライベート IP の Cloud SQL に到達する
    vpc_access {
      egress = "PRIVATE_RANGES_ONLY"
      network_interfaces {
        network    = google_compute_network.this.id
        subnetwork = google_compute_subnetwork.run.id
      }
    }

    containers {
      image = local.placeholder_image

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
        cpu_idle = true
      }

      dynamic "env" {
        for_each = merge(local.db_env, {
          DB_USER     = local.app_db_user
          DB_IAM_AUTH = "true"
        })
        content {
          name  = env.key
          value = env.value
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [
      template[0].containers[0].image,
      client,
      client_version,
    ]
  }

  depends_on = [
    google_project_iam_member.app,
    google_sql_user.app,
  ]
}

# IAP サービスエージェントがサービスを呼び出せるようにする
resource "google_project_service_identity" "iap" {
  provider = google-beta
  service  = "iap.googleapis.com"

  depends_on = [google_project_service.this]
}

resource "google_cloud_run_v2_service_iam_member" "iap_invoker" {
  count = var.iap_enabled ? 1 : 0

  name     = google_cloud_run_v2_service.app.name
  location = google_cloud_run_v2_service.app.location
  role     = "roles/run.invoker"
  member   = google_project_service_identity.iap.member
}

# IAP 経由のアクセスを許可するユーザー / グループ
resource "google_iap_web_cloud_run_service_iam_member" "access" {
  for_each = var.iap_enabled ? toset(var.iap_members) : toset([])

  cloud_run_service_name = google_cloud_run_v2_service.app.name
  location               = google_cloud_run_v2_service.app.location
  role                   = "roles/iap.httpsResourceAccessor"
  member                 = each.value
}

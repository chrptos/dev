resource "google_sql_database_instance" "this" {
  name                = var.name
  region              = var.region
  database_version    = "POSTGRES_16"
  deletion_protection = var.deletion_protection

  settings {
    edition           = "ENTERPRISE"
    tier              = var.db_tier
    availability_type = "ZONAL"
    disk_size         = 10

    # Cloud SQL Connector 経由の接続のみ許可する
    connector_enforcement = "REQUIRED"

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.this.id
    }

    database_flags {
      name  = "cloudsql.iam_authentication"
      value = "on"
    }

    backup_configuration {
      enabled = false
    }
  }

  depends_on = [google_service_networking_connection.psa]
}

resource "google_sql_database" "todo" {
  name     = "todo"
  instance = google_sql_database_instance.this.name
}

# マイグレーション用の組み込みユーザー（テーブルの所有者）。
# パスワードは ephemeral リソースで生成し、write-only 属性で渡すので tfstate に残らない。
ephemeral "random_password" "db_owner" {
  length  = 32
  special = false
}

resource "google_sql_user" "owner" {
  name                = "todo_owner"
  instance            = google_sql_database_instance.this.name
  password_wo         = ephemeral.random_password.db_owner.result
  password_wo_version = var.db_owner_password_version
}

# アプリは IAM データベース認証で接続する（パスワード不要）
resource "google_sql_user" "app" {
  name     = local.app_db_user
  instance = google_sql_database_instance.this.name
  type     = "CLOUD_IAM_SERVICE_ACCOUNT"
}

locals {
  # IAM サービスアカウントの DB ユーザー名はメールから .gserviceaccount.com を除いたもの
  app_db_user = trimsuffix(google_service_account.app.email, ".gserviceaccount.com")
}

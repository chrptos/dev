# Firestore（ネイティブモード）のデータベース
resource "google_firestore_database" "this" {
  project     = var.project_id
  name        = var.database_id
  location_id = var.location
  type        = "FIRESTORE_NATIVE"

  # destroy しても消さない（データを誤って失わないため）。消すときはコンソールから行う
  deletion_policy         = "ABANDON"
  delete_protection_state = var.delete_protection ? "DELETE_PROTECTION_ENABLED" : "DELETE_PROTECTION_DISABLED"
}

# TTL ポリシー：指定したフィールドの時刻を過ぎたドキュメントを自動で消す（design.md 8 章の保持期間）
resource "google_firestore_field" "ttl" {
  for_each = var.ttl_fields

  project    = var.project_id
  database   = google_firestore_database.this.name
  collection = each.key
  field      = each.value

  ttl_config {}

  # TTL 用のフィールドは検索に使わないので、単一フィールドのインデックスを作らない
  index_config {}
}

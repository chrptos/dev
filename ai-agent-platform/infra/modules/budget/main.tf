# プロジェクトの月の予算と、使った金額が閾値を超えたときの通知。
# 予算は請求先アカウントに作られるので、apply する人に請求先アカウントの権限（請求先アカウント管理者など）が要る。
# 予算は通知するだけで、超えても利用は止まらない。
data "google_project" "this" {
  project_id = var.project_id
}

resource "google_billing_budget" "this" {
  billing_account = var.billing_account_id
  display_name    = var.display_name

  budget_filter {
    projects = ["projects/${data.google_project.this.number}"]
  }

  amount {
    specified_amount {
      currency_code = var.currency_code
      units         = tostring(var.monthly_amount)
    }
  }

  dynamic "threshold_rules" {
    for_each = var.threshold_percents
    content {
      threshold_percent = threshold_rules.value
    }
  }

  all_updates_rule {
    monitoring_notification_channels = var.notification_channel_ids
    # 請求先アカウントの管理者にもメールを送る（既定の動き）
    disable_default_iam_recipients = false
  }
}

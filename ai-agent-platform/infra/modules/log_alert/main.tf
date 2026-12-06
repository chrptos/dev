# ログから件数を数える指標（ログベースの指標）と、件数が多すぎたら通知するアラート
resource "google_logging_metric" "this" {
  project     = var.project_id
  name        = var.metric_name
  description = var.description
  filter      = var.log_filter

  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"
    unit        = "1"
  }
}

resource "google_monitoring_alert_policy" "this" {
  project      = var.project_id
  display_name = var.alert_name
  combiner     = "OR"

  conditions {
    display_name = "${var.alert_name}（${var.alignment_period_seconds} 秒で ${var.threshold} 件超）"

    condition_threshold {
      filter          = "metric.type=\"logging.googleapis.com/user/${google_logging_metric.this.name}\" AND resource.type=\"${var.resource_type}\""
      comparison      = "COMPARISON_GT"
      threshold_value = var.threshold
      duration        = "0s"

      aggregations {
        alignment_period     = "${var.alignment_period_seconds}s"
        per_series_aligner   = "ALIGN_SUM"
        cross_series_reducer = "REDUCE_SUM"
      }

      trigger {
        count = 1
      }
    }
  }

  notification_channels = var.notification_channel_ids

  alert_strategy {
    auto_close = "1800s"
  }

  documentation {
    content   = var.documentation
    mime_type = "text/markdown"
  }
}

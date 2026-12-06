output "topic_name" {
  value = google_pubsub_topic.jobs.name
}

output "push_subscription_name" {
  value = google_pubsub_subscription.push.name
}

output "dead_letter_subscription_name" {
  description = "デッドレターに落ちたメッセージを確認する購読"
  value       = google_pubsub_subscription.dead_letter.name
}

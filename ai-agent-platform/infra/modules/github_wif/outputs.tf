output "provider_name" {
  description = "google-github-actions/auth の workload_identity_provider に渡す値"
  value       = google_iam_workload_identity_pool_provider.github.name
}

output "deployer_email" {
  value = google_service_account.deployer.email
}

output "deployer_member" {
  value = google_service_account.deployer.member
}

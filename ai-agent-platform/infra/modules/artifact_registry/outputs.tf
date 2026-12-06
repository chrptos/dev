output "repository_url" {
  description = "イメージの接頭辞（例: asia-northeast1-docker.pkg.dev/<project>/<repo>）"
  value       = "${google_artifact_registry_repository.this.location}-docker.pkg.dev/${google_artifact_registry_repository.this.project}/${google_artifact_registry_repository.this.repository_id}"
}

output "repository_id" {
  value = google_artifact_registry_repository.this.repository_id
}

output "location" {
  value = google_artifact_registry_repository.this.location
}

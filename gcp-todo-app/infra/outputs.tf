output "service_url" {
  description = "Cloud Run サービスの URL"
  value       = google_cloud_run_v2_service.app.uri
}

output "service_name" {
  value = google_cloud_run_v2_service.app.name
}

output "migrate_job_name" {
  value = google_cloud_run_v2_job.migrate.name
}

output "artifact_registry_repository" {
  description = "イメージの push 先（<region>-docker.pkg.dev/<project>/<repo>）"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.this.repository_id}"
}

output "sql_instance_connection_name" {
  value = google_sql_database_instance.this.connection_name
}

output "github_actions_variables" {
  description = "GitHub リポジトリの Actions variables に設定する値"
  value = {
    GCP_TODO_PROJECT_ID       = var.project_id
    GCP_TODO_REGION           = var.region
    GCP_TODO_WIF_PROVIDER     = google_iam_workload_identity_pool_provider.github.name
    GCP_TODO_DEPLOYER_SA      = google_service_account.deployer.email
    GCP_TODO_AR_REPOSITORY    = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.this.repository_id}"
    GCP_TODO_SERVICE_NAME     = google_cloud_run_v2_service.app.name
    GCP_TODO_MIGRATE_JOB_NAME = google_cloud_run_v2_job.migrate.name
  }
}

output "services" {
  description = "有効にした API。ほかのモジュールの depends_on に使う"
  value       = [for s in google_project_service.this : s.service]
}

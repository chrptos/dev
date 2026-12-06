# tfstate は GCS に置く。バケット名は環境ごとに違い、パブリックリポジトリに載せたくないので
# backend.hcl で渡す（terraform init -backend-config=backend.hcl）。backend.hcl はコミットしない。
terraform {
  backend "gcs" {}
}

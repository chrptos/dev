# infra

ai-agent-platform の Google Cloud 側を Terraform で作る。段階 0（Slack の受付とワーカー）に必要なものが入っている。設計は [../docs/design.md](../docs/design.md)。

## 構成

```
.
├── README.md                     本ドキュメント
├── modules/                      共通リソースの設計図（Child Modules）
│   ├── project_services/         API の有効化
│   ├── artifact_registry/        コンテナイメージの置き場所
│   ├── firestore/                Firestore のデータベースと TTL ポリシー
│   ├── secret/                   Secret Manager のシークレット（入れ物だけ）と読み取り権限
│   ├── pubsub_push/              ジョブのトピック、push 購読、デッドレター
│   ├── cloudrun_service/         Cloud Run のサービスと起動元の権限
│   ├── log_alert/                ログから件数を数える指標と、多すぎたら通知するアラート
│   └── budget/                   プロジェクトの月の予算と通知
└── environments/                 環境ごとの実行ディレクトリ（Root Modules）
    └── dev/                      開発環境（個人のプロトタイプ用）
        ├── backend.tf            tfstate の GCS 保存設定（バケット名は backend.hcl で渡す）
        ├── provider.tf           プロバイダの設定
        ├── main.tf               モジュールの呼び出しとサービスアカウント・権限
        ├── variables.tf          環境で受け取る変数
        ├── outputs.tf            Slack に設定する URL などの出力
        ├── terraform.tfvars.example   変数の値の例（コピーして terraform.tfvars を作る）
        └── backend.hcl.example        tfstate のバケットの例（コピーして backend.hcl を作る）
```

stg と prod は、社内に導入するときに `environments/dev` をコピーして作る。

```mermaid
flowchart LR
  S[Slack] -->|"/slack/events"| R[受付<br/>Cloud Run・公開]
  R -->|publish| T[(Pub/Sub トピック)]
  T -->|push・OIDC| W[ワーカー<br/>Cloud Run・非公開]
  T -.->|配信の上限を超えたら| D[(デッドレター)]
  R & W --> F[(Firestore)]
  R & W --> SM[Secret Manager]
  W --> G[Gemini]
```

## パブリックリポジトリでの注意

- **値はコミットしない**：`terraform.tfvars`（プロジェクト ID など）と `backend.hcl`（tfstate のバケット名）は `.gitignore` 済み。コミットするのは `*.example` だけ
- **シークレットの値は Terraform に渡さない**：Terraform はシークレットの入れ物と読み取り権限だけを作る。値を Terraform で作ると tfstate に平文で残るため、値は下の手順で `gcloud` から登録する
- **tfstate は GCS に置く**：手元に残さない。バケットは公開せず、バージョニングを有効にする
- `terraform plan` の出力にはプロジェクト ID やサービスの URL が出る。Issue や PR に貼らない

## 初回の手順

前提：Google Cloud のプロジェクトがあり、`gcloud auth application-default login` 済みで、自分にプロジェクトのオーナー相当の権限があること。

### 1. tfstate 用のバケットを作る（最初の 1 回だけ）

```bash
gcloud storage buckets create gs://<tfstate のバケット名> --location=asia-northeast1 --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets update gs://<tfstate のバケット名> --versioning
```

### 2. 値のファイルを作る

```bash
cd environments/dev
cp backend.hcl.example backend.hcl            # バケット名を書く
cp terraform.tfvars.example terraform.tfvars  # project_id、gemini_model、allowed_slack_team_ids を書く。services_enabled は false のまま
```

### 3. 1 回目の apply（Cloud Run 以外）

API、サービスアカウント、Firestore、Artifact Registry、シークレットの入れ物を作る。

```bash
terraform init -backend-config=backend.hcl
terraform apply
```

### 4. Slack アプリを作り、シークレットの値を登録する

[../slack-gateway/slack-app-manifest.yaml](../slack-gateway/slack-app-manifest.yaml) から Slack アプリを作り（`request_url` は後で設定する）、ワークスペースにインストールする。Bot User OAuth Token と Signing Secret をシークレットに登録する。値がシェルの履歴に残らないよう、`read -s` で読み込んでから渡す。

```bash
read -rs SLACK_BOT_TOKEN && printf '%s' "$SLACK_BOT_TOKEN" | gcloud secrets versions add agent-slack-bot-token --data-file=- && unset SLACK_BOT_TOKEN
read -rs SLACK_SIGNING_SECRET && printf '%s' "$SLACK_SIGNING_SECRET" | gcloud secrets versions add agent-slack-signing-secret --data-file=- && unset SLACK_SIGNING_SECRET
```

### 5. 2 回目の apply（Cloud Run と Pub/Sub）

`terraform.tfvars` の `services_enabled` を `true` にして apply する。Cloud Run はプレースホルダーのイメージ（Google の hello）で作られる。

```bash
terraform apply
terraform output slack_request_url
```

### 6. アプリのイメージをデプロイする

イメージの更新は Terraform の外で行う（Terraform はイメージの変更を無視する）。

```bash
REPO=$(terraform output -raw image_repository)
TAG=$(git rev-parse --short HEAD)
docker build --platform linux/amd64 -t "$REPO/slack-gateway:$TAG" ../../../slack-gateway
gcloud auth configure-docker "${REPO%%/*}"
docker push "$REPO/slack-gateway:$TAG"
gcloud run deploy "$(terraform output -raw worker_service)"   --image "$REPO/slack-gateway:$TAG" --region asia-northeast1
gcloud run deploy "$(terraform output -raw receiver_service)" --image "$REPO/slack-gateway:$TAG" --region asia-northeast1
```

受付とワーカーは同じイメージで、環境変数 `APP_ROLE`（Terraform が設定する）で起動するものが変わる。

### 7. Slack の Request URL を設定する

`terraform output slack_request_url` の URL を、Slack アプリの Event Subscriptions の Request URL に設定する。Slack が URL を確認したら、チャンネルにアプリを招待してスレッドで `@agent` とメンションする。

## 不正なリクエスト対策と監視

| 対策 | 場所 | 設定 |
|---|---|---|
| 許可したワークスペース以外からのイベントを無視する | 受付 | `allowed_slack_team_ids`（必須） |
| 1 人あたりの 1 日の実行回数の上限 | 受付・Firestore の `usage` | `daily_limit_per_user`（既定 50） |
| 署名の検証で断ったリクエスト（401）が 5 分で一定数を超えたら通知 | Cloud Logging の指標と Cloud Monitoring のアラート | `auth_failure_alert_threshold`（既定 100）、`alert_email` |
| 月の予算を超えそうなら通知 | 請求先アカウントの予算 | `billing_account_id`、`monthly_budget_amount` |

- `alert_email` と `billing_account_id` は個人や組織の情報なので、`terraform.tfvars` にだけ書く（コミットしない）
- 予算アラートを作るには、apply する人に請求先アカウントの権限（請求先アカウント管理者など）が要る。権限がなければ `billing_account_id` を書かずにおくと、予算アラートだけを作らずに進められる
- 予算は通知するだけで、超えても利用は止まらない
- 受付の URL への大量のリクエストを送信元ごとに止める Cloud Armor は、ロードバランサの費用がかかるので、社内導入時に検討する

## 運用

- **失敗し続けたジョブ**：最大配信回数を超えたジョブはデッドレターに溜まる。`terraform output dead_letter_subscription` の購読から確認する
- **削除保護**：Cloud Run と Firestore は既定で削除保護が有効。作り直すときは `deletion_protection = false` にして apply してから destroy する。Firestore は destroy しても消えない（`deletion_policy = "ABANDON"`）

## 確認

```bash
terraform fmt -check -recursive
cd environments/dev && terraform init -backend=false && terraform validate
```

# infra

> **2026-12-07 に、ここで作ったリソースはすべて削除した。** 作り直すときは下の「初回の手順」から始める（tfstate のバケットも作り直す）。下の「片付け」に削除の手順を残している。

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
│   ├── budget/                   プロジェクトの月の予算と通知
│   └── github_wif/               GitHub Actions からの鍵なしの認証（Workload Identity 連携）とデプロイ用のサービスアカウント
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

イメージの更新は Terraform の外で行う（Terraform はイメージの変更を無視する）。最初の 1 回は手で行う。2 回目以降は、下の「GitHub Actions からのデプロイ」を設定すれば、main へのマージで自動で行われる。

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

## GitHub Actions からのデプロイ

`main` に `slack-gateway/` の変更がマージされると、[.github/workflows/ai-agent-platform-deploy.yml](../../.github/workflows/ai-agent-platform-deploy.yml) が lint・型チェック・テストを通してからイメージをビルドし、ワーカー → 受付の順に Cloud Run を更新する。Actions の画面から手動（workflow_dispatch）でも動かせる。

認証は Workload Identity 連携で、サービスアカウントの鍵は作らない。受け付けるのは `github_repository` に指定したリポジトリの `main` ブランチからのトークンだけ（フォークや Pull Request からはデプロイできない）。デプロイ用のサービスアカウントが持つ権限は、受付とワーカーの 2 つのサービスへのデプロイ、このプロジェクトのイメージの置き場所への push、受付とワーカーの実行用サービスアカウントの指定だけ。

### 初回の設定

1. `terraform.tfvars` に `github_repository = "owner/name"` を書いて apply する
2. GitHub に値を登録する（`gh` で GitHub にログイン済みであること）。プロジェクト ID を含む値は、公開リポジトリのログで伏せ字になる **secrets** に、それ以外は **variables** に入れる。値は画面に表示せずに登録する

```bash
REPO=owner/name   # 自分のリポジトリ
terraform output -json github_actions_secrets | python3 -c 'import json,subprocess,sys; [subprocess.run(["gh","secret","set",k,"--repo",sys.argv[1]],input=v.encode(),check=True) for k,v in json.load(sys.stdin).items()]' "$REPO"
terraform output -json github_actions_variables | python3 -c 'import json,subprocess,sys; [subprocess.run(["gh","variable","set",k,"--repo",sys.argv[1],"--body",v],check=True) for k,v in json.load(sys.stdin).items()]' "$REPO"
```

`AI_AGENT_DEPLOY_ENABLED` が `true` になるまで、ワークフローは何もしない（インフラができる前に動いて失敗しないようにするため）。

### パブリックリポジトリでの注意

- Actions のログは誰でも見られる。プロジェクト ID を含む値は secrets で渡し、`gcloud run deploy` が表示するサービスの URL もログでは伏せている
- secrets と variables はリポジトリの設定画面から見える人が限られるが、値そのものは秘密ではない（認証は Workload Identity 連携の条件で守っている）

## 運用

- **失敗し続けたジョブ**：最大配信回数を超えたジョブはデッドレターに溜まる。`terraform output dead_letter_subscription` の購読から確認する
- **削除保護**：Cloud Run と Firestore は既定で削除保護が有効。作り直すときは `deletion_protection = false` にして apply してから destroy する。Firestore は destroy しても消えない（`deletion_policy = "ABANDON"`）

## 片付け

作ったものをすべて削除する手順（2026-12-07 に実施）。Firestore のデータ、シークレットの値、イメージは元に戻せない。

1. GitHub の Actions variables と secrets（`AI_AGENT_*`）を消す。`AI_AGENT_DEPLOY_ENABLED` がなくなると、デプロイのワークフローは何もしない
2. `terraform.tfvars` で `deletion_protection = false` にして apply する（Cloud Run と Firestore の削除保護を外す）
3. `terraform destroy` で Terraform が作ったものを消す。API の有効化はそのまま残る（`disable_on_destroy = false`）
4. Firestore のデータベースは destroy では消えない（`deletion_policy = "ABANDON"`）ので、`gcloud firestore databases delete --database='(default)'` で消す
5. tfstate のバケットを、古い版も含めて消す（`gcloud storage rm -r gs://<バケット>` のあと、バケット自体を削除）
6. Slack アプリを api.slack.com/apps から削除する
7. Workload Identity のプールは削除後 30 日間は同じ ID を使えない。30 日以内に作り直すなら `name` を変える

## 確認

```bash
terraform fmt -check -recursive
cd environments/dev && terraform init -backend=false && terraform validate
```

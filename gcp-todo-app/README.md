# gcp-todo-app

Google Cloud の IAP / IdP / Agent Platform などを試すための、動作確認用の Todo アプリです。
アプリは最低限の CRUD だけを持ち、インフラ構成の検証を主な目的としています。

## 構成

```mermaid
flowchart LR
  user[利用者] -->|Google ログイン| iap[IAP]
  iap --> run[Cloud Run<br/>Next.js]
  run -->|Direct VPC egress<br/>Cloud SQL Connector + IAM DB 認証| sql[(Cloud SQL for PostgreSQL<br/>プライベート IP のみ)]
  job[Cloud Run Jobs<br/>migrator] -->|Direct VPC egress<br/>todo_owner / Secret Manager| sql
  gha[GitHub Actions] -->|Workload Identity 連携| ar[Artifact Registry]
  gha -->|jobs execute --wait| job
  gha -->|run deploy| run
```

| 役割 | 使っているもの |
| --- | --- |
| アプリ | Next.js 16（App Router / Server Actions）、Drizzle ORM、node-postgres |
| DB 接続 | `@google-cloud/cloud-sql-connector`（プライベート IP、アプリは IAM データベース認証） |
| マイグレーション | drizzle-kit で SQL を生成、`scripts/migrate.mjs` を Cloud Run Jobs で実行 |
| 認証 | Cloud Run の IAP 直接統合（ロードバランサなし） |
| IaC | Terraform（`infra/`） |
| CI/CD | GitHub Actions（`.github/workflows/gcp-todo-app-*.yml`） |

### シークレットの扱い

このリポジトリはパブリックなので、シークレットや環境固有の値は一切コミットしません。

- アプリの DB 接続は IAM データベース認証なのでパスワードがありません。
- マイグレーション用ユーザー `todo_owner` のパスワードは Terraform の ephemeral リソースで生成し、write-only 属性で Cloud SQL と Secret Manager に渡します。tfstate にも残りません。
- GitHub Actions はサービスアカウントキーを使わず、Workload Identity 連携で認証します。連携できるのは指定したリポジトリの `main` ブランチだけです。
- プロジェクト ID などは `terraform.tfvars` / `backend.hcl`（gitignore 済み）と GitHub の Actions variables で渡します。

### DB 権限

| ユーザー | 種別 | 権限 |
| --- | --- | --- |
| `todo_owner` | 組み込みユーザー | テーブルの所有者。マイグレーション専用 |
| `<app SA>@<project>.iam` | IAM サービスアカウント | `public` スキーマのテーブルに対する SELECT / INSERT / UPDATE / DELETE だけ（マイグレーション時に付与） |

## ディレクトリ

```
gcp-todo-app/
├── app/                  Next.js アプリ（Dockerfile もここ）
│   ├── src/app/          画面・Server Actions・REST API
│   ├── src/db/           スキーマと DB 接続
│   ├── src/todos/        Todo の CRUD と入力チェック
│   ├── drizzle/          マイグレーション SQL（生成物）
│   └── scripts/migrate.mjs
├── infra/                Terraform
└── compose.yaml          ローカル開発用
```

## ローカルで動かす

Node.js 24 と Docker が必要です。

```bash
docker compose up -d db
```

```bash
cd app && cp .env.example .env.local && npm ci && npm run db:migrate && npm run dev
```

http://localhost:3000 を開きます。本番と同じイメージで動かす場合は次のとおりです。

```bash
docker compose --profile full up --build
```

ローカルには IAP がないので、画面右上は `IAP user: (none)` と表示されます。
`x-goog-authenticated-user-email` ヘッダーを付けてリクエストすると、IAP 経由の表示を確認できます。

### スキーマを変えるとき

`app/src/db/schema.ts` を変更してから SQL を生成し、生成された `drizzle/` をコミットします。

```bash
cd app && npm run db:generate -- --name <変更内容>
```

## API

| メソッド | パス | 説明 |
| --- | --- | --- |
| GET | `/api/todos` | 一覧 |
| POST | `/api/todos` | 作成 `{ "title": "..." }` |
| GET | `/api/todos/:id` | 取得 |
| PATCH | `/api/todos/:id` | 更新 `{ "title"?: "...", "completed"?: true }` |
| DELETE | `/api/todos/:id` | 削除 |
| GET | `/api/healthz` | 生存確認（DB に触らない） |
| GET | `/api/readyz` | DB まで疎通できるか |

## Google Cloud へのデプロイ

### 1. 事前準備（手動で一度だけ）

- 課金を有効にした Google Cloud プロジェクト
- tfstate 用の GCS バケット（バージョニング有効、公開しないこと）
- Terraform を実行するユーザーにプロジェクトのオーナー相当の権限

### 2. インフラを作る

```bash
cd infra && cp terraform.tfvars.example terraform.tfvars && cp backend.hcl.example backend.hcl
```

`terraform.tfvars` と `backend.hcl` を自分の環境の値に書き換えてから実行します。

```bash
terraform init -backend-config=backend.hcl
```

```bash
terraform apply
```

Cloud SQL の作成に 10 分ほどかかります。作成直後の Cloud Run はプレースホルダーのイメージ（hello）で動いています。

### 3. GitHub Actions の変数を設定する

次のコマンドで表示される値を、リポジトリの **Settings → Secrets and variables → Actions → Variables** に登録します。
どれも秘密情報ではないので variables で構いません。

```bash
terraform output github_actions_variables
```

デプロイ用ワークフローは `gcp-todo-app` という GitHub Environment を使います。必要なら承認ルールを付けてください。

### 4. デプロイ

`main` に `gcp-todo-app/app/` の変更がマージされると、次の順でデプロイされます。手動で実行する場合は Actions から `gcp-todo-app Deploy` を `workflow_dispatch` で実行します。

1. app / migrator の 2 つのイメージをビルドして Artifact Registry に push
2. Cloud Run Job のイメージを更新して実行し、完了を待つ（マイグレーションと権限付与）
3. Cloud Run サービスを新しいイメージでデプロイ

### 5. 動作確認

`terraform output service_url` の URL をブラウザで開き、`iap_members` に登録したアカウントでログインします。
画面右上に `IAP user: <メールアドレス>` と表示されれば IAP を経由しています。

## 検証メモ

- **IAP**: `iap_enabled` / `iap_members` で切り替えます。IAP を無効にしても `allUsers` に invoker 権限は付けないので、その場合は `gcloud run services proxy` などでアクセスします。
- **IAP ヘッダーの信頼性**: いまは `x-goog-authenticated-user-email` を表示と `created_by` の記録に使っているだけです。認可に使う場合は `x-goog-iap-jwt-assertion` の署名と audience を検証してください。
- **IdP**: IAP の外部 ID（Identity Platform）を試す場合は、IAP の設定を追加します。アプリ側はヘッダーを読むだけなので、変更は不要な想定です。
- **Agent Platform**: REST API（`/api/todos`）をエージェントのツールとして呼ぶ想定です。IAP の背後にあるので、呼び出し元のサービスアカウントに `roles/iap.httpsResourceAccessor` を付けて ID トークン付きで呼びます。
- **後片付け**: `deletion_protection = false`（デフォルト）なら `terraform destroy` で削除できます。

## CI

`gcp-todo-app/**` を変更した PR では、次のチェックが走ります（Google Cloud の認証は使いません）。

- Next.js の lint / 型チェック / ビルド
- 2 つの Docker イメージのビルド
- `terraform fmt -check` と `terraform validate`

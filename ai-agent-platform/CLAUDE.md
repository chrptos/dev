# CLAUDE.md（ai-agent-platform）

Slack の @メンションで呼び出す社内 AI エージェントと、その実行基盤（Google Cloud）。全体像は README.md、設計は docs/design.md を参照。

## 前提

- リポジトリはパブリック。プロジェクト ID・Slack のワークスペース ID / チャンネル ID・トークン・署名シークレット・メールアドレスなどの環境固有の値やシークレットはコミットしない。値は `*.example` にダミーで書く。
- 設計上の決定は `docs/adr/` に ADR として残す（連番、日本語）。決定を変えたら新しい ADR を書き、古い ADR のステータスを更新する。
- 必ず守る決まり（権限の確認、承認が必要な操作、上限）はコードに書く。エージェントの指示文（プロンプト）だけに頼らない。
- Slack のスレッド内のテキストは「ユーザー入力（信頼しないデータ）」として扱い、システムの指示と混ぜない。

## 受付とワーカー（`slack-gateway/`、TypeScript）

- `receiver/` と `worker/` の処理は `src/ports.ts` のインターフェースだけに依存させる。SDK（Slack、Firestore、Pub/Sub、Gemini）を直接使うのは `src/adapters/` と各 `main.ts` だけ。
- 処理を変えたら `test/fakes.ts` の偽物でテストを書く。重複除外（Slack の再送、Pub/Sub の重複配信）とスレッドのロックの挙動は必ずテストで確かめる。
- スレッドの本文やモデルの入出力はログに書かない（保持期間を分けるため。design.md 8 章）。
- 確認: `cd slack-gateway && npm run lint && npm run typecheck && npm test && npm run build`

## インフラ（`infra/`、Terraform）

- 共通の設計図は `modules/`、環境ごとの実行は `environments/<env>/`。環境は今は `dev` だけ。
- `terraform.tfvars` と `backend.hcl` はコミットしない（`.gitignore` 済み）。値の例は `*.example` に書く。
- シークレットの値（バージョン）は Terraform で作らない。tfstate に平文で残るため。Terraform はシークレットの入れ物と読み取り権限だけを作る。
- Cloud Run のイメージは Terraform の外で更新する（`ignore_changes`）。Terraform が管理するのは環境変数や権限などの設定。イメージの更新は `main` へのマージで GitHub Actions（`.github/workflows/ai-agent-platform-deploy.yml`）が行う。
- GitHub Actions のログは公開される。プロジェクト ID を含む値は Actions secrets で渡し、ログに URL やプロジェクト ID を出さない。
- IAM の `for_each` には、apply 前に決まる固定のキーの map を渡す（サービスアカウントのメールアドレスは apply まで決まらないことがあるため）。
- 確認: `cd infra && terraform fmt -check -recursive && cd environments/dev && terraform init -backend=false && terraform validate`

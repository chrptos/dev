# CLAUDE.md（gcp-todo-app）

Google Cloud（IAP / Cloud Run / Cloud SQL など）を検証するための Todo アプリ。全体像は README.md を参照。

## 前提

- リポジトリはパブリック。プロジェクト ID・メールアドレス・パスワード・キーなどの環境固有の値やシークレットはコミットしない。値は `*.example` にダミーで書く。
- アプリの Next.js は 16 系（`cacheComponents: true`）。コードを書く前に `app/node_modules/next/dist/docs/` の該当ドキュメントを読む（`app/AGENTS.md`）。

## アプリ（`app/`）

- DB アクセスは `src/todos/repository.ts` に集める。読み取りは `connection()` を呼んでからにして、ビルド時のプリレンダーで DB に触らないようにする。
- DB を読むサーバーコンポーネントは `<Suspense>` で囲む。
- スキーマを変えたら `npm run db:generate -- --name <名前>` で SQL を生成し、`drizzle/` をコミットする。生成済みの SQL は手で書き換えない。
- 確認: `npm run lint && npm run typecheck && npm run build`

## インフラ（`infra/`）

- Cloud Run のイメージは GitHub Actions が更新する。Terraform 側は `ignore_changes` でイメージを無視している。
- 確認: `terraform fmt -check -recursive && terraform init -backend=false && terraform validate`

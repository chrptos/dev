# ai-agent-platform

Slack のスレッドで `@agent` とメンションすると、そのスレッドの内容をもとに社内 AI エージェントが調査・回答・作業する仕組みと、そのエージェントを動かす実行基盤（Google Cloud）。

## 状態

**完了（2026-12-07）。Google Cloud 上のリソースは削除済み。**

目的だった「Slack のスレッドで `@agent` とメンションしてエージェントを呼び出す」ところまでを作り、個人の Slack ワークスペースと Google Cloud プロジェクトで動くことを確かめて区切りとした。

- **できたこと**：Slack からの呼び出し（受付 → Pub/Sub → ワーカー → Gemini → スレッドに返信）、重複除外・スレッドのロック・再試行・失敗の通知、不正なリクエスト対策（署名の検証、ワークスペースの限定、1 日の回数制限、401 の監視）、Terraform、`main` へのマージでの自動デプロイ（GitHub Actions、Workload Identity 連携）
- **動作確認**：スレッドでメンションすると Gemini の要約が返る、失敗時は 5 回再試行してスレッドに通知する、署名のないリクエストは 401、ワーカーへの直接の呼び出しは 403（design.md 12 章）
- **保留にしたこと**：段階 1 の社内 Q&A。答える側のコード（`RAG_CORPUS` を設定したときだけ社内文書をもとに答える）は `main` にあるが、文書の検索に使う RAG Engine は、既定のモード（Spanner モード）だと使っていない時間も費用がかかる可能性があるため作っていない。再開するときは、Serverless モードの RAG Engine か、文書が少なければ RAG を使わずに文書を直接 Gemini に読ませる方法から検討する
- **削除したもの**：Google Cloud のリソース一式（Terraform で作ったもの、Firestore のデータベース、tfstate のバケット）、GitHub の Actions secrets と variables、Slack アプリ。作り直すときは [infra/README.md](infra/README.md) の「初回の手順」から始める

受付とワーカーは [slack-gateway/](slack-gateway/)、Google Cloud 側は [infra/](infra/)（Terraform）。

## ドキュメント

- [docs/design.md](docs/design.md) — システム設計（要件、構成、処理の流れ、権限、未決事項）
- [docs/adr/](docs/adr/) — 設計上の決定の記録

## 想定する用途

- 社内業務の自動化（Slack / ドキュメント / チケット連携）
- 開発支援（調査、PR レビュー、CI 連携）
- データ分析（BigQuery への自然言語での問い合わせ）

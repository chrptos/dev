# ai-agent-platform

Slack のスレッドで `@agent` とメンションすると、そのスレッドの内容をもとに社内 AI エージェントが調査・回答・作業する仕組みと、そのエージェントを動かす実行基盤（Google Cloud）。

## 状態

段階 0（土台）は完了（2026-12-06）。個人の Slack ワークスペースと Google Cloud プロジェクトで、スレッドでメンションすると要約が返るところまで動いている。受付とワーカーは [slack-gateway/](slack-gateway/)、Google Cloud 側は [infra/](infra/)（Terraform）、`main` へのマージで GitHub Actions がデプロイする。次は段階 1（社内 Q&A）。

## ドキュメント

- [docs/design.md](docs/design.md) — システム設計（要件、構成、処理の流れ、権限、未決事項）
- [docs/adr/](docs/adr/) — 設計上の決定の記録

## 想定する用途

- 社内業務の自動化（Slack / ドキュメント / チケット連携）
- 開発支援（調査、PR レビュー、CI 連携）
- データ分析（BigQuery への自然言語での問い合わせ）

# ai-agent-platform

Slack のスレッドで `@agent` とメンションすると、そのスレッドの内容をもとに社内 AI エージェントが調査・回答・作業する仕組みと、そのエージェントを動かす実行基盤（Google Cloud）。

## 状態

段階 0（土台）を実装中。受付とワーカー（[slack-gateway/](slack-gateway/)）のコードとテスト、Google Cloud 側の Terraform（[infra/](infra/)）はあるが、実際の Slack と Google Cloud ではまだ動かしていない。

## ドキュメント

- [docs/design.md](docs/design.md) — システム設計（要件、構成、処理の流れ、権限、未決事項）
- [docs/adr/](docs/adr/) — 設計上の決定の記録

## 想定する用途

- 社内業務の自動化（Slack / ドキュメント / チケット連携）
- 開発支援（調査、PR レビュー、CI 連携）
- データ分析（BigQuery への自然言語での問い合わせ）

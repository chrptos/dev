# 0004. 受付とワーカーを TypeScript で書く

## ステータス
承認済み（エージェントの作り方は [ADR 0005](0005-stage1-gemini-rag-without-adk.md) で、段階 1 は ADK を使わずワーカーから Gemini を呼ぶことにした）

## 日付
2026-12-06

## コンテキスト
- 設計書では、受付とワーカー（Slack との接続、Pub/Sub、Firestore）を Python で書く想定だった
- 開発者は TypeScript で書きたい。同じリポジトリの gcp-todo-app も TypeScript
- Slack の公式 SDK の Bolt for JavaScript は、Slack 公式のエージェントのサンプル（`bolt-js-starter-agent`）もあり、Python 版と同じように使える。Google Cloud の Node.js 用クライアント（Pub/Sub、Firestore、Gen AI SDK）も揃っている
- ADK は TypeScript に対応しているが、ADK のドキュメントで Agent Runtime へのデプロイに対応しているのは Python と Go だけ（2026-12 時点）
- 段階 0 ではエージェントを作らず、ワーカーが Gemini を 1 回呼んでスレッドを要約するだけ

## 検討した選択肢
1. **受付とワーカーは TypeScript、エージェントは段階 1 の前に決める（採用）**: 段階 0 はすべて TypeScript で作れる。エージェントは ADR 0002 のとおり Python の ADK で Agent Runtime に載せるか、TypeScript の ADK をワーカーの中で動かすかを、段階 1 の前に決める
2. **すべて Python（元の設計）**: 言語が 1 つで、ADK と Agent Runtime の公式の組み合わせそのまま — 開発者が書きたい言語ではない
3. **すべて TypeScript にし、エージェントはワーカーの中で動かすと今決める**: 言語が 1 つで済む — Agent Runtime のセッション管理、Agent Identity、Agent Gateway を使いにくくなり、ADR 0002 を見直すことになる。段階 0 の時点で決める必要はない

## 決定
受付とワーカーは TypeScript（Node.js 24、Slack Bolt for JavaScript）で書き、`ai-agent-platform/slack-gateway/` に置く。同じコードから、起動するエントリーポイントを変えて 2 つの Cloud Run サービスとして動かす。エージェントの言語は段階 1 の前に決める。それまでは ADR 0002（Python の ADK を Agent Runtime で動かす）を前提にする。

## 理由
- **開発者が書きたい言語で書ける**：段階 0 の範囲はすべて TypeScript で揃う
- **Slack 側の SDK に不足がない**：Bolt for JavaScript は Slack の公式 SDK で、エージェント向けの機能（進捗の表示、ストリーミング）も揃っている
- **エージェントとは API 越しにつながる**：ワーカーからエージェントへの呼び出しは 1 つのインターフェースの裏に閉じるので、エージェントが Python でも TypeScript でも、ワーカー側の作りは変わらない

## トレードオフ・リスク
- **2 つの言語を扱う可能性がある**：エージェントを Python にすると、依存の管理、lint、テスト、CI が 2 系統になる
- **ADK の TypeScript 版の成熟度**：エージェントも TypeScript にする場合、Python 版と機能の差がないかを段階 1 の前に確かめる

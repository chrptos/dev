# slack-gateway

Slack の @メンションを受け取り、ワーカーで処理してスレッドに返す、受付とワーカー（TypeScript）。ワーカーは、環境変数 `RAG_CORPUS`（RAG Engine のコーパス）が設定されていれば社内ドキュメントをもとに出典付きで答え（段階 1、[ADR 0005](../docs/adr/0005-stage1-gemini-rag-without-adk.md)）、なければスレッドを要約して返す（段階 0）。設計は [../docs/design.md](../docs/design.md)、言語の決定は [ADR 0004](../docs/adr/0004-typescript-for-slack-gateway.md)。

## 構成

```
src/
├── config.ts          環境変数の読み込み（zod）
├── job.ts             受付からワーカーに渡すジョブの形
├── ports.ts           外部（Slack / Pub/Sub / Firestore / Gemini）とのインターフェース
├── logger.ts          Cloud Logging 向けの構造化ログ
├── adapters/          ports.ts の実装（Slack Web API、Firestore、Pub/Sub、Gemini と RAG Engine の検索）
├── receiver/
│   ├── main.ts        受付のエントリーポイント（Slack Bolt）
│   └── mention.ts     app_mention の処理（重複除外 → 「考え中…」→ ジョブ投入）
└── worker/
    ├── main.ts        ワーカーのエントリーポイント
    ├── server.ts      Pub/Sub の push を受ける HTTP サーバー
    ├── pubsub-push.ts push の本文からジョブを取り出す
    ├── process-job.ts ジョブの処理（ロック → スレッド取得 → 回答 → 返信）
    ├── format-answer.ts 回答と出典を Slack の文面にする
    └── transcript.ts  スレッドをモデルに渡すテキストにする
test/                  偽物（fakes.ts）に差し替えた単体テスト
```

`receiver/` と `worker/` の処理は `ports.ts` のインターフェースだけに依存する。SDK を直接使うのは `adapters/` と各 `main.ts` だけにする。

## 処理の要点

| 受付 | ワーカー |
|---|---|
| bot からのメンションは無視する | `run` に記録済みのジョブは何もしない（Pub/Sub の重複配信） |
| 許可していないワークスペース（`ALLOWED_TEAM_IDS` 以外）からのイベントは、何も記録せずに無視する | |
| `slack_event` に `event_id` を登録できなければ何もしない（Slack の再送） | スレッドのロックを取れなければ 429 を返し、Pub/Sub の再試行で後からやり直す |
| ユーザーごとの 1 日の回数を `usage` で数え、`DAILY_LIMIT_PER_USER` を超えたらスレッドで断る（重複除外の後なので、再送は数えない） | |
| スレッドに「考え中…」を投稿し、ジョブを Pub/Sub に入れてから Slack に応答する（`processBeforeResponse`） | メンションまでのスレッドをもとに答え、「考え中…」を回答に書き換える。出典は Gemini の応答のグラウンディングの情報（検索で実際に見つかった文書）だけから作り、根拠がなければその旨を添える |
| 途中で失敗したら記録を消し、Slack の再送でやり直せるようにする | 失敗したら 500 で再試行。最後の配信（`deliveryAttempt` が `MAX_DELIVERY_ATTEMPTS`）なら失敗をスレッドに伝えて終える |

Pub/Sub の購読には、デッドレタートピックを必ず設定する（`deliveryAttempt` はデッドレターを設定した購読でだけ付く）。

## Google Cloud 側で必要なもの（段階 0）

[../infra/](../infra/) の Terraform で作る。中身は次のとおり。

- Firestore（ネイティブモード）。`slack_event`、`run`、`thread`、`usage` の `expireAt` に TTL ポリシーを設定する
- Pub/Sub のトピックと push サブスクリプション（push 先はワーカーの `/pubsub`、OIDC 認証、確認応答期限 600 秒、デッドレター付き）
- Cloud Run を 2 つ（同じイメージ）
  - 受付：未認証の呼び出しを許可（Slack の署名で検証する）、最小インスタンス 1
  - ワーカー：未認証の呼び出しを許可しない。環境変数 `APP_ROLE=worker` を設定する。リクエストのタイムアウトを 600 秒にする
- Secret Manager：`SLACK_BOT_TOKEN`、`SLACK_SIGNING_SECRET`
- サービスアカウントの権限：受付は Firestore の読み書きと Pub/Sub への publish、ワーカーは Firestore の読み書きと Vertex AI の呼び出し

## Slack アプリ

[slack-app-manifest.yaml](slack-app-manifest.yaml) から作る。`request_url` は受付の Cloud Run の URL に置き換える。

## 開発

```bash
npm install
cp .env.example .env   # 値を入れる。.env はコミットしない
npm run lint && npm run typecheck && npm test && npm run build
```

受付はトークンを使って起動時に Slack に問い合わせるため、ローカルで動かすには実際の Slack アプリのトークンが要る。

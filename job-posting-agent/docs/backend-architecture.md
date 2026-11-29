# バックエンドのコーディングアーキテクチャ

バックエンド（`backend/src/job_posting_agent/`）は、**controller → service → repository** の3層で書く。目的はレビューを楽にすること。差分がどの層にあるかを見れば、確かめるべきことが分かるようにする。

見た目はよくある3層だが、**依存の向きは疎結合なレイヤードアーキテクチャ**のままにしている。service は repository の実物を知らず、`services/interfaces.py` の約束（`Protocol`）だけを知る。

- 層の構成を選んだ理由：[adr/0001-backend-layered-architecture.md](adr/0001-backend-layered-architecture.md)
- 層の名前を3層の呼び名にした理由：[adr/0002-rename-layers-to-controller-service-repository.md](adr/0002-rename-layers-to-controller-service-repository.md)

## 1. 層と依存の向き

```
          seed（管理用のスクリプト。main の組み立て関数を使う）
                 ↓
          main（組み立て）
          ↓            ↓
    controllers    repositories      ← 同じ高さ。お互いを import しない
          ↓            ↓
          services（サービスとインターフェース）
                 ↓
          models（型、エラー、決まりごと）
```

- 上の層は下の層を呼んでよい。下の層は上の層を知らない
- **repositories は services のインターフェース（`interfaces.py` の `Protocol`）を実装する**。services は repositories を import しない（依存性の逆転）
- controllers と repositories はお互いを import しない。つなぐのは `main.py` だけ
- この向きは import-linter で確かめる（`pyproject.toml` の `[tool.importlinter]`）。違反すると `tests/test_architecture.py` が落ちる

ほかの呼び方との対応：

| この構成 | 以前の名前 | クリーンアーキテクチャ |
|---|---|---|
| `controllers/` | presentation | コントローラーとプレゼンター |
| `services/` | application | ユースケース |
| `repositories/` | infrastructure | ゲートウェイ、フレームワークとドライバー |
| `models/` | domain | エンティティ |

## 2. 各層の役割

| 層 | 置くもの | import してよいもの | 置かないもの |
|---|---|---|---|
| `models/` | 型（`UserId`、`JobSummary`、`Perspective`、`AgentEvent`）、エラー、決まりごと（文字数の上限など） | 標準ライブラリ、pydantic | FastAPI、ADK、google-genai、SQLAlchemy、httpx |
| `services/` | サービス（処理の手順）、インターフェース（`interfaces.py` の `Protocol`） | models | FastAPI、ADK、google-genai、SQLAlchemy、httpx |
| `controllers/http/` | ルート、レスポンスの形、エラーから HTTP ステータスへの変換、SSE への変換 | services、models、FastAPI | SQL、ADK の Runner やセッション |
| `controllers/agent/` | AI に見せる指示文、ツール、エージェントの定義 | services、models、ADK（`LlmAgent`、`ToolContext`） | SQL、ADK の Runner やセッション |
| `repositories/` | DB の接続とテーブル、SQL のリポジトリ、ADK の Runner とセッション、URL の取得、IAP の検証、回数制限の実装 | services、models、外部ライブラリ | 処理の決まりごと |
| `main.py`、`seed.py` | 組み立て（どの実装を使うかを決める）、設定の読み込み | すべて | 処理の中身 |
| `config.py` | 設定（環境変数） | — | main と seed 以外からは import しない |

`repositories/` には DB 以外のもの（ADK、URL の取得、IAP）も置く。「services の外にある、技術の詳細の実装」をまとめて repositories と呼ぶ。

## 3. ファイルの地図

### メッセージを1つ送ると、どのファイルを通るか

```
ブラウザ
  │ POST /api/sessions/{id}/messages
  ▼
controllers/http/routes.py       受け取る（post_message）
controllers/http/deps.py         利用者を決める（検証は repositories/auth.py）
  ▼
services/conversation.py         決まりを確かめる
  │   持ち主か → 長すぎないか → PDF は本物か → 回数制限
  ▼
repositories/adk/runner.py       ADK と Gemini でエージェントを動かす
  │   AI が読むもの：controllers/agent/instruction.py（指示文）
  │   AI が呼ぶもの：controllers/agent/tools.py（ツール）
  │       └ 例：save_job_summary
  │           → services/summary.py
  │           → repositories/sql.py（SQL で保存）
  ▼
controllers/http/sse.py          返事を少しずつ画面に流す
  │   会話は repositories/adk/conversations.py が DB に残す
  ▼
ブラウザ
```

### 機能ごとに、関係するファイル

| 機能 | models | services | repositories | controllers |
|---|---|---|---|---|
| 会話（チャット） | `entities.py` の Conversation、UserMessage | `conversation.py` | `adk/conversations.py`（保存）、`adk/runner.py`（AI を動かす） | `http/routes.py`、`http/sse.py` |
| 求人票の入手 | `entities.py` の JobPosting、WebPage | `job_posting.py` | `sql.py`（DB）、`web_fetcher.py`（URL） | `agent/tools.py` の fetch_job_posting_from_db / from_url |
| 要約 | `entities.py` の JobSummary | `summary.py` | `sql.py` | `agent/tools.py` の save / list / get_job_summary |
| 観点 | `entities.py` の Perspective と上限 | `perspective.py` | `sql.py` | `agent/tools.py` の list / get / save / delete_perspective |
| ログイン | `entities.py` の UserId | — | `auth.py`（IAP の検証） | `http/deps.py` |
| 回数制限 | — | `conversation.py` が呼ぶ | `rate_limit.py` | — |

### どの機能でも使うファイル

| ファイル | 役目 |
|---|---|
| `models/errors.py` | エラーの種類（見つからない、長すぎる、など） |
| `services/interfaces.py` | サービスが外の技術に求める約束（「保存できるもの」など） |
| `services/bundles.py` | サービスをまとめて入口（HTTP、AI のツール）に渡すための入れ物 |
| `repositories/db/engine.py`、`tables.py` | DB の接続とテーブル |
| `controllers/http/errors.py`、`schemas.py` | エラーを HTTP ステータスに変える、レスポンスの形 |
| `controllers/agent/definition.py` | 指示文とツールを1つのエージェントにまとめる |
| `controllers/http/static.py` | 本番で画面（React のビルド）を配る |
| `main.py` | 全部を組み立てる場所。どの実装を使うかを決める |
| `config.py` | 環境変数の設定 |
| `seed.py` | 初期データ（チーム共通の観点、サンプルの求人票）を入れる |

## 4. AI エージェントの置き場所

AI エージェントは、HTTP と並ぶ**もう1つの入口**として扱う。

| 部分 | 層 | 理由 |
|---|---|---|
| 指示文、ツール、エージェントの定義 | `controllers/agent/` | AI にとっての「画面」。AI が見るもの、呼べるものを決める |
| ADK の Runner を動かす処理 | `repositories/adk/runner.py` | 技術の詳細。`AgentRunner` の裏に隠す |
| 会話の保存（ADK のセッション） | `repositories/adk/conversations.py` | 技術の詳細。`ConversationStore` の裏に隠す |

ツールはサービスを呼ぶだけにする。**必ず守る決まりは指示文ではなくサービスに書く**。指示文に任せてよいのは「どのツールを、どの順で呼ぶか」の判断だけ。

## 5. 決まりごと（レビューのチェックリスト）

1. **利用者**：利用者を決めるのは `controllers/http/deps.py`（`current_user`）と、ツールの `tool_context.user_id` の2か所だけ。サービスは `UserId` を必ず引数で受け取り、`ensure_user` で確かめる
2. **SQL**：SQLAlchemy は `repositories/` の外で使わない。リポジトリはどのメソッドも持ち主（`owner`）で絞り込む
3. **決まりの場所**：文字数や件数の上限、持ち主の確認、回数制限、添付ファイルの確認はサービス（と models）に書く。ルートとツールには書かない
4. **エラー**：サービスは `models/errors.py` のエラーを投げる。HTTP ステータスへの変換は `controllers/http/errors.py`、ツールの戻り値への変換は `controllers/agent/tools.py` でだけ行う
5. **外部のデータ**：URL、PDF、DB の本文は、AI に渡すときに「信用しないデータ」として印を付ける（`untrusted_content`）
6. **設定**：`config.py` を読むのは `main.py` と `seed.py` だけ。他の層には、必要な値を引数で渡す
7. **ADK と Gemini**：ADK の Runner とセッションに触るのは `repositories/adk/` だけ

## 6. テストの置き場所

| 対象 | 置き場所 | 差し替えるもの |
|---|---|---|
| models の決まり | `tests/models/` | なし |
| サービス | `tests/services/` | インターフェースの偽物（`tests/fakes.py`） |
| リポジトリ、URL 取得、IAP、ADK | `tests/repositories/` | SQLite、`httpx.MockTransport`、手元で作った鍵 |
| ルートとツール | `tests/controllers/` | 偽のモデル（`ScriptedLlm`）と SQLite で端から端まで |
| 層の向き | `tests/test_architecture.py` | なし（import-linter を実行する） |

## 7. 新しい機能を足すときの手順

1. 型や決まりが要るなら `models/` に足す
2. 処理の手順を `services/` のサービスに書く。外の技術が要るなら `interfaces.py` に `Protocol` を足す
3. `repositories/` でインターフェースを実装する
4. `controllers/` に入口（ルートかツール）を足す。サービスを呼ぶだけにする
5. `main.py` で組み立てる
6. それぞれの層のテストを書く

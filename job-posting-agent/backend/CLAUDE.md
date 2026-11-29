# CLAUDE.md（job-posting-agent/backend）

FastAPI と ADK で書いた、求人票エージェントのバックエンド。**controller → service → repository** の3層で書く。ただし service は repository の実物を知らず、`services/interfaces.py` の `Protocol` だけを知る（依存性の逆転）。詳しくは `../docs/backend-architecture.md`、理由は `../docs/adr/0001-backend-layered-architecture.md` と `../docs/adr/0002-rename-layers-to-controller-service-repository.md`。

## 層と import の向き

```
seed → main → controllers | repositories → services → models
```

- `models/`：型、エラー、決まりごと（`entities.py`、`errors.py`）。FastAPI、ADK、google-genai、SQLAlchemy、httpx を import しない
- `services/`：サービスとインターフェース（`interfaces.py` の `Protocol`）。models だけを import する
- `controllers/http/`：ルート。サービスを呼んで結果を返すだけ
- `controllers/agent/`：AI の指示文とツール。ツールはサービスを呼ぶだけ
- `repositories/`：インターフェースの実装（SQL、ADK の Runner とセッション、URL 取得、IAP、回数制限）。DB 以外もここに置く
- `main.py`：組み立て。`config.py` を読むのは `main.py` と `seed.py` だけ

controllers と repositories はお互いを import しない。

## コードを書くときの決まり

1. 利用者を決めるのは `controllers/http/deps.py` の `current_user` と、ツールの `tool_context.user_id` だけ。サービスは利用者を引数で受け取り、`ensure_user` で確かめる
2. 必ず守る決まり（持ち主の確認、上限、回数制限、添付ファイルの確認）はサービスか models に書く。ルート、ツール、指示文には書かない
3. SQL と SQLAlchemy は `repositories/` だけ。リポジトリのどのメソッドも持ち主で絞り込む
4. エラーは `models/errors.py` のものを投げる。HTTP ステータスへの変換は `controllers/http/errors.py`、ツールの戻り値への変換は `controllers/agent/tools.py` だけ
5. URL、PDF、DB の本文を AI に渡すときは `untrusted_content` として印を付ける
6. ADK の Runner とセッション（`google.adk.runners`、`google.adk.sessions`）を使うのは `repositories/adk/` だけ

## 新しい機能を足す手順

models（型と決まり）→ services（サービスと、必要なら `Protocol`）→ repositories（実装）→ controllers（ルートかツール）→ main（組み立て）→ 各層のテスト。

## テスト

- `tests/models/`、`tests/services/`（`tests/fakes.py` の偽物を使う）、`tests/repositories/`、`tests/controllers/`（`ScriptedLlm` と SQLite で端から端まで）に分ける
- 層の向きは `tests/test_architecture.py` が import-linter で確かめる

変更したら、次がすべて通ることを確かめる。

```bash
uv run pytest && uv run ruff check . && uv run ruff format --check .
```

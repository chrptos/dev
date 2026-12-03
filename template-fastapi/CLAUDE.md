# CLAUDE.md（template-fastapi）

FastAPI で Web アプリを始めるためのテンプレート。**controller → service → repository** の3層で書く。ただし service は repository の実物を知らず、`services/interfaces.py` の `Protocol` だけを知る（依存性の逆転）。考え方は `../job-posting-agent/docs/backend-architecture.md` と同じ。

## 層と import の向き

```
main → controllers | repositories → services → models
```

- `models/`：型、エラー、決まりごと（`entities.py`、`errors.py`）。FastAPI や DB のライブラリを import しない
- `services/`：サービスとインターフェース（`interfaces.py` の `Protocol`）。models だけを import する
- `controllers/http/`：ルート、リクエストとレスポンスの形、エラーから HTTP ステータスへの変換。サービスを呼んで結果を返すだけ
- `repositories/`：インターフェースの実装（DB、外部 API など）
- `main.py`：組み立て。`config.py` を読むのは `main.py` だけ

controllers と repositories はお互いを import しない。この向きは `tests/test_architecture.py` が import-linter で確かめる。

## コードを書くときの決まり

1. 必ず守る決まり（文字数や件数の上限、持ち主の確認など）はサービスか models に書く。ルートには書かない
2. エラーは `models/errors.py` のものを投げる。HTTP ステータスへの変換は `controllers/http/errors.py` だけ
3. 設定は `main.py` で読み、必要な値を引数で渡す

## 新しい機能を足す手順

models（型と決まり）→ services（サービスと、必要なら `Protocol`）→ repositories（実装）→ controllers（ルート）→ main（組み立て）→ 各層のテスト。

## テスト

- `tests/models/`、`tests/services/`（`tests/fakes.py` の偽物を使う）、`tests/controllers/`（`TestClient` で端から端まで）に分ける

変更したら、次がすべて通ることを確かめる。

```bash
uv run pytest && uv run ruff check . && uv run ruff format --check .
```

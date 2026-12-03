# template-fastapi

FastAPI で Web アプリ（API サーバー）を始めるためのテンプレート。例として「アイテム」の CRUD を入れてある。

## 使い方

```bash
cd template-fastapi
uv sync
cp .env.example .env   # 必要なら
uv run uvicorn --factory app.main:create_app --reload
```

- API: http://localhost:8000/api/items
- ヘルスチェック: http://localhost:8000/health
- API ドキュメント（Swagger UI）: http://localhost:8000/docs

## テストとリント

```bash
uv run pytest
uv run ruff check .
uv run ruff format --check .
```

## 構成

```
src/app/
├── main.py              組み立て（どの実装を使うかを決める）
├── config.py            設定（環境変数と .env）
├── models/              型、エラー、決まりごと
│   ├── entities.py
│   └── errors.py
├── services/            処理の手順
│   ├── interfaces.py    外の技術に求める約束（Protocol）
│   └── items.py
├── repositories/        Protocol の実装（DB、外部 API など）
│   └── memory.py        メモリ上の実装（例）
└── controllers/http/    HTTP の入口
    ├── routes.py
    ├── schemas.py
    ├── deps.py
    └── errors.py        エラー → HTTP ステータス
```

層の向きは `main → controllers | repositories → services → models`。`tests/test_architecture.py` が import-linter で確かめる。

## 新しいプロジェクトに使うとき

1. ディレクトリをコピーする（例: `cp -r template-fastapi my-app`）
2. `pyproject.toml` の `name` と `description` を変える
3. `models/entities.py` の `Item` を自分のアプリの型に置き換え、サービス、リポジトリ、ルートも合わせて変える
4. DB を使うときは `repositories/` に `ItemRepository` を満たす実装（例: SQLAlchemy）を足し、`main.py` で差し替える

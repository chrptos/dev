# 0002. 層の名前を controller / service / repository に寄せる

## ステータス
提案中

## 日付
2026-11-29

## コンテキスト
- [ADR 0001](0001-backend-layered-architecture.md) で、バックエンドを4層（domain / application / presentation / infrastructure）の疎結合なレイヤードアーキテクチャにした
- 使ってみると、**それぞれのファイルが何をしているのか分かりづらい**という声が出た。層の名前（application、infrastructure など）から、中身を想像しにくい
- 「controller → service → repository の3層でよいのでは」という問いも出た。調べると、今の構成も呼び出しの流れはこの3層と同じで、違いは次の2点だけだった
  - service が repository の実物を import せず、`Protocol` だけを知る（依存性の逆転）
  - repository の位置に、DB だけでなく ADK の Runner、URL の取得、IAP の検証も入る
- ADK を service が直接 import すると、service のテストに AI と DB の用意が要り、Agent Runtime に移すときに決まりごとのコードまで書き直すことになる。依存の向きは変えたくない

## 検討した選択肢
1. **名前だけ3層に寄せ、依存の向きは今のまま（採用）**: `presentation` → `controllers`、`application` → `services`、`infrastructure` → `repositories`、`domain` → `models`。中身と import の向き、import-linter の決まりはそのまま
2. **素朴な3層にする（service が実装を直接 import）**: `interfaces.py` と偽物が要らなくなる — service が ADK を知ることになり、テストが重くなり、技術を変えたときに決まりごとのコードまで差分が出るため採らなかった
3. **今の名前のまま、ドキュメントにファイルの地図を足す**: コードは変えずに済む — 層の名前の分かりにくさは残るため、地図を足すことは採用案に含めたうえで、名前も変えた
4. **機能ごとのディレクトリ（`perspective/` の中に層を作る）**: 機能単位で読める — 約1,000行の規模では層の構成を作り直す負担が大きいため採らなかった

## 決定
層のディレクトリを `controllers/`、`services/`、`repositories/`、`models/` に改名する。依存の向き（`seed → main → controllers | repositories → services → models`）と依存性の逆転は ADR 0001 のまま変えない。

## 理由
- **誰でも知っている名前になる**：controller / service / repository は Web アプリでよく使う呼び名で、新しく読む人がディレクトリ名から役目を想像しやすい
- **一番効く部分は残る**：service が ADK や SQL を知らないこと、それを import-linter で機械的に確かめることはそのまま
- **変更が小さい**：ディレクトリとファイルの名前、import の書き換えだけで、処理の内容と API の形は変わらない

## トレードオフ・リスク
- **`repositories/` に DB 以外のものが入る**：ADK の Runner、URL の取得、IAP の検証、回数制限は、ふつうの意味の「リポジトリ」ではない。「services の外にある、技術の詳細の実装」をまとめて repositories と呼ぶ、と [backend-architecture.md](../backend-architecture.md) と `backend/CLAUDE.md` に書いて補う。違和感が強くなったら、`repositories/` と `adapters/` に分けることを検討する
- **素朴な3層と見分けにくい**：名前が3層なので、「service から repository の実物を直接 import してよい」と思われやすい。これは import-linter（`services` は `sqlalchemy`、`google`、`httpx` などを import できない）とレビューのチェックリストで止める
- **ADR 0001 と名前がずれる**：ADR 0001 は古い名前（domain、application など）で書かれている。0001 は当時の記録として残し、名前の対応表を backend-architecture.md に置く
- **ファイル名も一部変えた**：`domain/models.py` → `models/entities.py`、`application/services.py` → `services/bundles.py`、`infrastructure/repositories.py` → `repositories/sql.py`、`application/*_service.py` → `services/*.py`。古い名前で覚えている人は探し直しになる

## 影響範囲
- `backend/src/job_posting_agent/` と `backend/tests/` のディレクトリとファイルの名前、import の書き換え
- `backend/pyproject.toml` の import-linter の設定（層の名前）と `tests/test_architecture.py`
- `backend/CLAUDE.md`、`docs/backend-architecture.md`（ファイルの地図を追加）、`README.md`、`docs/design.md`
- 起動のエントリポイント（`job_posting_agent.main:create_app`）、Dockerfile、`.claude/launch.json`、フロントエンドは変わらない

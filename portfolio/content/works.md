<!--
作品の一覧です。「## 作品名」ごとに 1 作品です。上から順に番号が付きます。

見出しのすぐ下の「- 項目: 値」の行が作品の情報です。
  category  目録でまとめるグループ名
  summary   目録に出す一行説明
  stack     使った技術（カンマ区切り）
  status    In progress / Shipped / Soon（Soon は薄く表示され、詳細は出ません）
  progress  進み具合（0〜100）
  year      年
  role      担当
  link      リンク先 URL
その下の文章が詳細欄の本文です。
-->

## job-posting-agent

- category: AI Agents
- summary: 求人票を項目に整理し、ネクストアクションを提案するエージェント
- stack: ADK, FastAPI, Cloud Run, IAP
- status: In progress
- progress: 60
- year: 2026
- role: 設計・実装
- link: #

求人票は DB、PDF、Web の URL、貼り付けたテキストとさまざまな形でやってきます。このエージェントはどれを受け取っても、決まった項目にまとめます。

さらに、読む人の立場（応募者、採用担当、エージェント）ごとに、次に取るべき行動を提案します。公開範囲は IAP で許可した人だけに絞っています。

## 次のエージェント

- category: AI Agents
- summary: 準備中
- status: Soon

## template-fastapi

- category: Backend & Templates
- summary: FastAPI で API サーバーを始めるためのテンプレート
- stack: Python, FastAPI, uv, pytest
- status: Shipped
- progress: 100
- year: 2026
- role: 設計・実装
- link: #

FastAPI で Web アプリを始めるためのテンプレートです。例として「アイテム」の CRUD が入っていて、層の分け方とテストの書き方をそのまま真似できます。

依存関係は uv で管理し、アプリはファクトリ関数から作ります。テストのたびに新しいアプリを組み立てられるからです。

## ADR の書き方

- category: Writing
- summary: 準備中
- stack: Essay
- status: Soon

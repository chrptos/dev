# 0002. エージェントを ADK で書き、Agent Runtime で動かす

## ステータス
先送り（段階 1 は ADK を使わない。段階 2 の前に改めて決める。[ADR 0005](0005-stage1-gemini-rag-without-adk.md)）

## 日付
2026-12-06

## コンテキスト
- 実行環境は Google Cloud。2026 年 4 月に Vertex AI は Gemini Enterprise Agent Platform に再編され、Agent Runtime（旧 Agent Engine）、Agent Identity、Agent Gateway、Memory Bank が揃った
- 用途は社内業務の自動化、開発支援、データ分析。エージェントを用途ごとに増やしていく予定
- エージェントごとの権限の分離、ツールと外部への接続先の制限、監査ログが必要
- 同じ構成（Cloud Run の Slack 受付 + ADK + Agent Engine）を食べログが本番で使っている
- モデルは Gemini と Claude のどちらも候補（Agent Platform の Model Garden からどちらも使える）

## 検討した選択肢
1. **ADK で書き、Agent Runtime にデプロイする（採用）**: セッション管理、Agent Identity、Agent Gateway、監視との連携がマネージドで使える
2. **ADK で書き、ワーカーの Cloud Run の中で直接動かす**: 構成が単純で、ローカルでの再現もしやすい — セッションの保存、エージェントごとの ID、通信の制限を自前で用意する必要がある。将来この形に移す余地は残す（ワーカーからの呼び出しを 1 か所に閉じる）
3. **LangGraph（Deep Agents）で書く**: 実績が多く、Open SWE のような OSS がある — Agent Runtime、Agent Identity、Memory Bank との連携は ADK の方が素直。食べログも同じ比較で ADK を選んでいる
4. **Claude Agent SDK / Claude Managed Agents を使う**: Claude のエージェントとしての能力をそのまま使え、コード実行のサンドボックスもある — Google Cloud の ID とネットワークの統制（Agent Identity、Agent Gateway）の外に出る部分がある。コーディングエージェントを作る段階で改めて検討する

## 決定
エージェントは ADK（Python）で書き、Agent Runtime にデプロイする。ワーカーからは、エージェントの呼び出しを 1 つのモジュール（インターフェース）の裏に閉じ、実行場所を差し替えられるようにする。モデルは ADK の設定で選び、Gemini と Claude のどちらも使えるようにしておく。

## 理由
- **統制の仕組みがそろっている**：Agent Identity でエージェントごとに ID を分け、Agent Gateway でツールと外部への接続先を制限できる。社内で使う上で一番手間のかかる部分をマネージドで済ませられる
- **セッション管理を任せられる**：スレッドとセッションの対応だけを自分で持てばよい
- **モデルを選べる**：ADK はモデルに依存しないので、用途ごとに Gemini と Claude を使い分けられる
- **前例がある**：食べログが同じ構成で本番運用している

## トレードオフ・リスク
- **Google Cloud への依存が強くなる**：Agent Runtime、Agent Identity、Agent Gateway はほかのクラウドにない。ワーカーからの呼び出しをインターフェースの裏に閉じ、ワーカーの中で ADK を直接動かす形（選択肢 2）に戻せるようにしておく
- **機能の成熟度**：Agent Gateway の一部はプレビュー。本番で必須にする前に GA の状況を確認する
- **ローカル開発**：Agent Runtime はローカルで動かせないので、開発中は ADK をローカルで直接動かし、dev 環境で Agent Runtime に載せて確認する
- **コスト**：Agent Runtime の vCPU とメモリの料金がモデルの料金とは別にかかる。料金は公式ページで確認してから見積もる

import type { Job } from "./job.js";

/**
 * 外部（Slack、Pub/Sub、Firestore、Gemini）とのやりとりの境界。
 * 受付とワーカーの処理はこのインターフェースだけに依存し、テストでは test/fakes.ts の偽物に差し替える。
 */

/** 受け取った Slack のイベントの記録（Slack の再送の重複除外） */
export interface EventLedger {
  /** 初めて見るイベントなら記録して true、すでに記録済みなら false */
  markSeen(eventId: string): Promise<boolean>;
  /** 受付の処理が途中で失敗したときに記録を消し、Slack の再送で処理し直せるようにする */
  forget(eventId: string): Promise<void>;
}

export type RunStatus = "succeeded" | "failed";

/** ワーカーの実行の記録（Pub/Sub の重複配信の重複除外） */
export interface RunLedger {
  isFinished(jobId: string): Promise<boolean>;
  finish(job: Job, status: RunStatus, detail?: string): Promise<void>;
}

/** スレッドのロック（同じスレッドの依頼を 1 つずつ処理する） */
export interface ThreadLock {
  /** ロックが空いているか、期限切れか、同じ owner が持っていれば取得して true */
  acquire(key: string, owner: string, ttlMs: number): Promise<boolean>;
  /** owner が持っているときだけ解放する */
  release(key: string, owner: string): Promise<void>;
}

/** ユーザーごとの実行回数（1 日の上限。費用の暴走を防ぐ） */
export interface UsageLimiter {
  /**
   * key（ユーザーと日付）の回数を 1 増やす。増やした後の回数が limit 以下なら allowed: true。
   * 上限を超えていたら増やさずに allowed: false を返す。
   */
  tryConsume(key: string, limit: number): Promise<{ allowed: boolean; count: number }>;
}

export interface JobQueue {
  enqueue(job: Job): Promise<void>;
}

export interface ThreadMessage {
  ts: string;
  user?: string;
  botId?: string;
  text: string;
}

export interface SlackGateway {
  postInThread(channel: string, threadTs: string, text: string): Promise<string>;
  update(channel: string, ts: string, text: string): Promise<void>;
  /** スレッドのメッセージを古い順にすべて返す（ページングは実装側で行う） */
  threadMessages(channel: string, threadTs: string): Promise<ThreadMessage[]>;
}

/** 回答の根拠にした文書（検索で実際に見つかったもの） */
export interface Source {
  uri: string;
  title?: string;
}

export interface Answer {
  text: string;
  /**
   * 根拠の文書。null は「検索をしない応答（要約など）なので出典を出さない」、
   * 空の配列は「検索したが根拠が見つからなかった」を表す。
   * 出典はモデルが本文に書いた URL ではなく、検索の結果（グラウンディングの情報）から組み立てる（design.md 9.3）
   */
  sources: Source[] | null;
}

/** スレッドの発言から応答を作る（段階 1：社内 Q&A。RAG Engine が未設定なら段階 0 の要約） */
export interface Answerer {
  answer(transcript: string): Promise<Answer>;
}

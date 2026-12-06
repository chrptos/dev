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

export interface Summarizer {
  summarize(transcript: string): Promise<string>;
}

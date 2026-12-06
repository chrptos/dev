import { type Firestore, Timestamp } from "@google-cloud/firestore";
import type { Job } from "../job.js";
import type { EventLedger, RunLedger, RunStatus, ThreadLock, UsageLimiter } from "../ports.js";

/**
 * Firestore のコレクション（design.md 8 章）。
 * 各ドキュメントの expireAt を Firestore の TTL ポリシーの対象にして、保持期間を過ぎたら自動で消す。
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const EVENT_RETENTION_MS = 1 * DAY_MS;
const USAGE_RETENTION_MS = 2 * DAY_MS;
const RECORD_RETENTION_MS = 90 * DAY_MS;

const ALREADY_EXISTS = 6;

function expireAt(retentionMs: number, now = Date.now()): Timestamp {
  return Timestamp.fromMillis(now + retentionMs);
}

function isAlreadyExists(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === ALREADY_EXISTS;
}

/** slack_event: Slack の再送の重複除外 */
export class FirestoreEventLedger implements EventLedger {
  constructor(private readonly db: Firestore) {}

  async markSeen(eventId: string): Promise<boolean> {
    try {
      await this.db
        .collection("slack_event")
        .doc(eventId)
        .create({ receivedAt: Timestamp.now(), expireAt: expireAt(EVENT_RETENTION_MS) });
      return true;
    } catch (error) {
      if (isAlreadyExists(error)) return false;
      throw error;
    }
  }

  async forget(eventId: string): Promise<void> {
    await this.db.collection("slack_event").doc(eventId).delete();
  }
}

/** run: ワーカーの実行の記録 */
export class FirestoreRunLedger implements RunLedger {
  constructor(private readonly db: Firestore) {}

  async isFinished(jobId: string): Promise<boolean> {
    const snap = await this.db.collection("run").doc(jobId).get();
    return snap.exists && snap.get("status") !== undefined;
  }

  async finish(job: Job, status: RunStatus, detail?: string): Promise<void> {
    await this.db
      .collection("run")
      .doc(job.jobId)
      .set({
        teamId: job.teamId,
        channel: job.channel,
        threadTs: job.threadTs,
        user: job.user,
        status,
        detail: detail ?? null,
        finishedAt: Timestamp.now(),
        expireAt: expireAt(RECORD_RETENTION_MS),
      });
  }
}

/** thread: スレッドのロック（トランザクションで取得・解放する） */
export class FirestoreThreadLock implements ThreadLock {
  constructor(private readonly db: Firestore) {}

  async acquire(key: string, owner: string, ttlMs: number): Promise<boolean> {
    const ref = this.db.collection("thread").doc(key);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const now = Date.now();
      const currentOwner = snap.get("lockOwner") as string | undefined;
      const expiresAt = snap.get("lockExpiresAt") as Timestamp | undefined;
      const free = !currentOwner || currentOwner === owner || !expiresAt || expiresAt.toMillis() <= now;
      if (!free) return false;
      tx.set(
        ref,
        {
          lockOwner: owner,
          lockExpiresAt: Timestamp.fromMillis(now + ttlMs),
          expireAt: expireAt(RECORD_RETENTION_MS, now),
        },
        { merge: true },
      );
      return true;
    });
  }

  async release(key: string, owner: string): Promise<void> {
    const ref = this.db.collection("thread").doc(key);
    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.get("lockOwner") !== owner) return;
      tx.set(ref, { lockOwner: null, lockExpiresAt: null }, { merge: true });
    });
  }
}

/** usage: ユーザーごとの 1 日の実行回数（トランザクションで数える） */
export class FirestoreUsageLimiter implements UsageLimiter {
  constructor(private readonly db: Firestore) {}

  async tryConsume(key: string, limit: number): Promise<{ allowed: boolean; count: number }> {
    const ref = this.db.collection("usage").doc(key);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const current = (snap.get("count") as number | undefined) ?? 0;
      if (current >= limit) return { allowed: false, count: current };
      tx.set(ref, { count: current + 1, expireAt: expireAt(USAGE_RETENTION_MS) }, { merge: true });
      return { allowed: true, count: current + 1 };
    });
  }
}

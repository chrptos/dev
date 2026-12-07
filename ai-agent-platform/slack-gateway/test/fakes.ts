import type { Job } from "../src/job.js";
import type {
  EventLedger,
  JobQueue,
  RunLedger,
  RunStatus,
  SlackGateway,
  Answer,
  Answerer,
  ThreadLock,
  ThreadMessage,
  UsageLimiter,
} from "../src/ports.js";

export class FakeEventLedger implements EventLedger {
  readonly seen = new Set<string>();
  async markSeen(eventId: string): Promise<boolean> {
    if (this.seen.has(eventId)) return false;
    this.seen.add(eventId);
    return true;
  }
  async forget(eventId: string): Promise<void> {
    this.seen.delete(eventId);
  }
}

export class FakeRunLedger implements RunLedger {
  readonly finished = new Map<string, { status: RunStatus; detail?: string }>();
  async isFinished(jobId: string): Promise<boolean> {
    return this.finished.has(jobId);
  }
  async finish(job: Job, status: RunStatus, detail?: string): Promise<void> {
    this.finished.set(job.jobId, { status, detail });
  }
}

export class FakeThreadLock implements ThreadLock {
  readonly locks = new Map<string, { owner: string; expiresAt: number }>();
  now = () => Date.now();
  async acquire(key: string, owner: string, ttlMs: number): Promise<boolean> {
    const current = this.locks.get(key);
    if (current && current.owner !== owner && current.expiresAt > this.now()) return false;
    this.locks.set(key, { owner, expiresAt: this.now() + ttlMs });
    return true;
  }
  async release(key: string, owner: string): Promise<void> {
    if (this.locks.get(key)?.owner === owner) this.locks.delete(key);
  }
}

export class FakeUsageLimiter implements UsageLimiter {
  readonly counts = new Map<string, number>();
  async tryConsume(key: string, limit: number): Promise<{ allowed: boolean; count: number }> {
    const current = this.counts.get(key) ?? 0;
    if (current >= limit) return { allowed: false, count: current };
    this.counts.set(key, current + 1);
    return { allowed: true, count: current + 1 };
  }
}

export class FakeJobQueue implements JobQueue {
  readonly jobs: Job[] = [];
  failWith?: Error;
  async enqueue(job: Job): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.jobs.push(job);
  }
}

export class FakeSlack implements SlackGateway {
  readonly posts: { channel: string; threadTs: string; text: string; ts: string }[] = [];
  readonly updates: { channel: string; ts: string; text: string }[] = [];
  messages: ThreadMessage[] = [];
  private next = 1;

  async postInThread(channel: string, threadTs: string, text: string): Promise<string> {
    const ts = `1800000000.${String(this.next++).padStart(6, "0")}`;
    this.posts.push({ channel, threadTs, text, ts });
    return ts;
  }
  async update(channel: string, ts: string, text: string): Promise<void> {
    this.updates.push({ channel, ts, text });
  }
  async threadMessages(): Promise<ThreadMessage[]> {
    return this.messages;
  }
  lastUpdateText(): string | undefined {
    return this.updates.at(-1)?.text;
  }
}

export class FakeAnswerer implements Answerer {
  readonly inputs: string[] = [];
  failTimes = 0;
  next: Answer = { text: "回答です", sources: [{ uri: "https://drive.google.com/file/d/doc1", title: "就業規則" }] };
  async answer(transcript: string): Promise<Answer> {
    this.inputs.push(transcript);
    if (this.failTimes > 0) {
      this.failTimes--;
      throw new Error("model unavailable");
    }
    return this.next;
  }
}

export function makeJob(overrides: Partial<Job> = {}): Job {
  return {
    jobId: "Ev001",
    teamId: "T001",
    channel: "C001",
    threadTs: "1700000000.000100",
    mentionTs: "1700000000.000300",
    user: "U001",
    progressTs: "1700000000.000400",
    ...overrides,
  };
}

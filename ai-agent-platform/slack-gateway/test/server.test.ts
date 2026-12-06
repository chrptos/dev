import { describe, expect, it } from "vitest";
import { silentLogger } from "../src/logger.js";
import { handlePush } from "../src/worker/server.js";
import type { WorkerDeps } from "../src/worker/process-job.js";
import { threadKey } from "../src/job.js";
import { FakeRunLedger, FakeSlack, FakeSummarizer, FakeThreadLock, makeJob } from "./fakes.js";

function setup(): WorkerDeps & { lock: FakeThreadLock; summarizer: FakeSummarizer } {
  const slack = new FakeSlack();
  slack.messages = [{ ts: "1700000000.000100", user: "U001", text: "相談です" }];
  return {
    runs: new FakeRunLedger(),
    lock: new FakeThreadLock(),
    slack,
    summarizer: new FakeSummarizer(),
    logger: silentLogger,
    maxAttempts: 3,
    lockTtlMs: 60_000,
  };
}

function envelope(data: unknown, deliveryAttempt?: number) {
  return {
    message: { data: Buffer.from(JSON.stringify(data)).toString("base64"), messageId: "m1" },
    subscription: "projects/p/subscriptions/s",
    ...(deliveryAttempt ? { deliveryAttempt } : {}),
  };
}

describe("handlePush", () => {
  it("処理できたら 204（ack）", async () => {
    await expect(handlePush(envelope(makeJob()), setup())).resolves.toBe(204);
  });

  it("スレッドが処理中なら 429（ack せず、Pub/Sub が後で再試行する）", async () => {
    const deps = setup();
    const job = makeJob();
    await deps.lock.acquire(threadKey(job), "EvOther", 60_000);

    await expect(handlePush(envelope(job), deps)).resolves.toBe(429);
  });

  it("処理に失敗したら 500（再試行）、最後の配信なら 204", async () => {
    const deps = setup();
    deps.summarizer.failTimes = 99;

    await expect(handlePush(envelope(makeJob(), 1), deps)).resolves.toBe(500);
    await expect(handlePush(envelope(makeJob(), 3), deps)).resolves.toBe(204);
  });

  it("形の壊れたメッセージは再試行しても直らないので 204 で捨てる", async () => {
    const deps = setup();
    await expect(handlePush({ foo: "bar" }, deps)).resolves.toBe(204);
    await expect(handlePush(envelope({ jobId: "x" }), deps)).resolves.toBe(204);
    await expect(handlePush({ message: { data: "not-base64-json" } }, deps)).resolves.toBe(204);
  });
});

describe("createWorkerServer", () => {
  it("GET /health に 200 を返す（/healthz は Cloud Run で予約されていて届かないため使わない）", async () => {
    const { createWorkerServer } = await import("../src/worker/server.js");
    const server = createWorkerServer(setup());
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    try {
      const ok = await fetch(`http://127.0.0.1:${port}/health`);
      expect(ok.status).toBe(200);
      const old = await fetch(`http://127.0.0.1:${port}/healthz`);
      expect(old.status).toBe(404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

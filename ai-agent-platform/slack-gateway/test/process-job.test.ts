import { describe, expect, it } from "vitest";
import { threadKey } from "../src/job.js";
import { silentLogger } from "../src/logger.js";
import { NO_SOURCE_NOTE } from "../src/worker/format-answer.js";
import { EMPTY_TEXT, FAILED_TEXT, type WorkerDeps, processJob } from "../src/worker/process-job.js";
import { FakeRunLedger, FakeSlack, FakeAnswerer, FakeThreadLock, makeJob } from "./fakes.js";

function setup() {
  const slack = new FakeSlack();
  slack.messages = [
    { ts: "1700000000.000100", user: "U001", text: "リリース日を決めたい" },
    { ts: "1700000000.000200", user: "U002", text: "来週の水曜でどうでしょう" },
    { ts: "1700000000.000300", user: "U001", text: "<@UBOT> まとめて" },
    { ts: "1700000000.000400", botId: "BSELF", text: "考え中…" },
    { ts: "1700000000.000500", user: "U003", text: "メンションの後の発言" },
  ];
  const deps: WorkerDeps & {
    runs: FakeRunLedger;
    lock: FakeThreadLock;
    slack: FakeSlack;
    answerer: FakeAnswerer;
  } = {
    runs: new FakeRunLedger(),
    lock: new FakeThreadLock(),
    slack,
    answerer: new FakeAnswerer(),
    logger: silentLogger,
    selfBotId: "BSELF",
    maxAttempts: 3,
    lockTtlMs: 60_000,
  };
  return deps;
}

describe("processJob", () => {
  it("メンションまでのスレッドをもとに回答し、進捗メッセージを出典付きの回答に書き換える", async () => {
    const deps = setup();
    const job = makeJob();

    await expect(processJob(job, 1, deps)).resolves.toBe("done");

    expect(deps.answerer.inputs).toEqual([
      "[<@U001>] リリース日を決めたい\n[<@U002>] 来週の水曜でどうでしょう\n[<@U001>] <@UBOT> まとめて",
    ]);
    expect(deps.slack.updates.map((u) => u.ts)).toEqual([job.progressTs, job.progressTs]);
    expect(deps.slack.lastUpdateText()).toBe("回答です\n\n*出典*\n• <https://drive.google.com/file/d/doc1|就業規則>");
    expect(deps.runs.finished.get(job.jobId)).toEqual({ status: "succeeded", detail: undefined });
    expect(deps.lock.locks.size).toBe(0);
  });

  it("処理済みのジョブの重複配信は何もしない", async () => {
    const deps = setup();
    const job = makeJob();
    await processJob(job, 1, deps);

    await expect(processJob(job, 1, deps)).resolves.toBe("duplicate");

    expect(deps.answerer.inputs).toHaveLength(1);
  });

  it("同じスレッドを別のジョブが処理中なら busy を返し、何もしない", async () => {
    const deps = setup();
    const job = makeJob();
    await deps.lock.acquire(threadKey(job), "EvOther", 60_000);

    await expect(processJob(job, 1, deps)).resolves.toBe("busy");

    expect(deps.slack.updates).toHaveLength(0);
    expect(deps.runs.finished.size).toBe(0);
    expect(deps.lock.locks.get(threadKey(job))?.owner).toBe("EvOther");
  });

  it("ロックの期限が切れていれば取得して処理する", async () => {
    const deps = setup();
    const job = makeJob();
    await deps.lock.acquire(threadKey(job), "EvOther", -1);

    await expect(processJob(job, 1, deps)).resolves.toBe("done");
  });

  it("前の配信で同じジョブが持ったままのロックは、取り直して処理する", async () => {
    const deps = setup();
    const job = makeJob();
    await deps.lock.acquire(threadKey(job), job.jobId, 60_000);

    await expect(processJob(job, 2, deps)).resolves.toBe("done");
  });

  it("最後の配信より前に失敗したら、例外を投げて再試行に任せ、ロックは解放する", async () => {
    const deps = setup();
    deps.answerer.failTimes = 1;
    const job = makeJob();

    await expect(processJob(job, 1, deps)).rejects.toThrow("model unavailable");
    expect(deps.runs.finished.size).toBe(0);
    expect(deps.lock.locks.size).toBe(0);

    await expect(processJob(job, 2, deps)).resolves.toBe("done");
    expect(deps.runs.finished.get(job.jobId)?.status).toBe("succeeded");
  });

  it("最後の配信で失敗したら、失敗をスレッドに伝えて done を返す", async () => {
    const deps = setup();
    deps.answerer.failTimes = 99;
    const job = makeJob();

    await expect(processJob(job, 3, deps)).resolves.toBe("done");

    expect(deps.slack.lastUpdateText()).toBe(FAILED_TEXT);
    expect(deps.runs.finished.get(job.jobId)).toEqual({ status: "failed", detail: "model unavailable" });
  });

  it("読み取れる発言がなければ、モデルを呼ばずにそう伝える", async () => {
    const deps = setup();
    deps.slack.messages = [{ ts: "1700000000.000400", botId: "BSELF", text: "考え中…" }];

    await expect(processJob(makeJob(), 1, deps)).resolves.toBe("done");

    expect(deps.answerer.inputs).toHaveLength(0);
    expect(deps.slack.lastUpdateText()).toBe(EMPTY_TEXT);
  });

  it("検索で根拠が見つからなければ、その旨を添えて返す", async () => {
    const deps = setup();
    deps.answerer.next = { text: "見つかりませんでした", sources: [] };

    await processJob(makeJob(), 1, deps);

    expect(deps.slack.lastUpdateText()).toBe(`見つかりませんでした\n\n${NO_SOURCE_NOTE}`);
  });

  it("要約（出典なしの応答）は本文だけを返す", async () => {
    const deps = setup();
    deps.answerer.next = { text: "要約です", sources: null };

    await processJob(makeJob(), 1, deps);

    expect(deps.slack.lastUpdateText()).toBe("要約です");
  });
});

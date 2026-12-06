import { describe, expect, it } from "vitest";
import { silentLogger } from "../src/logger.js";
import {
  ENQUEUE_FAILED_TEXT,
  THINKING_TEXT,
  handleMention,
  localDate,
  rateLimitedText,
  type MentionInput,
} from "../src/receiver/mention.js";
import { FakeEventLedger, FakeJobQueue, FakeSlack, FakeUsageLimiter } from "./fakes.js";

function setup(overrides: { dailyLimit?: number; now?: () => Date } = {}) {
  return {
    events: new FakeEventLedger(),
    slack: new FakeSlack(),
    queue: new FakeJobQueue(),
    limiter: new FakeUsageLimiter(),
    policy: {
      allowedTeamIds: new Set(["T001"]),
      dailyLimit: overrides.dailyLimit ?? 50,
      timeZone: "Asia/Tokyo",
      now: overrides.now ?? (() => new Date("2026-12-06T03:00:00Z")),
    },
    logger: silentLogger,
  };
}

const mentionInThread: MentionInput = {
  eventId: "Ev001",
  teamId: "T001",
  channel: "C001",
  ts: "1700000000.000300",
  threadTs: "1700000000.000100",
  user: "U001",
};

describe("handleMention", () => {
  it("スレッド内のメンションで「考え中…」を投稿し、ジョブを投入する", async () => {
    const deps = setup();

    await expect(handleMention(mentionInThread, deps)).resolves.toBe("enqueued");

    expect(deps.slack.posts).toHaveLength(1);
    expect(deps.slack.posts[0]).toMatchObject({ channel: "C001", threadTs: "1700000000.000100", text: THINKING_TEXT });
    expect(deps.queue.jobs).toEqual([
      {
        jobId: "Ev001",
        teamId: "T001",
        channel: "C001",
        threadTs: "1700000000.000100",
        mentionTs: "1700000000.000300",
        user: "U001",
        progressTs: deps.slack.posts[0]?.ts,
      },
    ]);
  });

  it("チャンネル直下のメンションは、そのメッセージを起点にスレッドを作る", async () => {
    const deps = setup();

    await handleMention({ ...mentionInThread, threadTs: undefined }, deps);

    expect(deps.slack.posts[0]?.threadTs).toBe("1700000000.000300");
    expect(deps.queue.jobs[0]?.threadTs).toBe("1700000000.000300");
  });

  it("同じ event_id の再送は 1 回しか処理しない", async () => {
    const deps = setup();

    await handleMention(mentionInThread, deps);
    await expect(handleMention(mentionInThread, deps)).resolves.toBe("duplicate");

    expect(deps.slack.posts).toHaveLength(1);
    expect(deps.queue.jobs).toHaveLength(1);
  });

  it("bot からのメンションには反応しない", async () => {
    const deps = setup();

    await expect(handleMention({ ...mentionInThread, botId: "B999" }, deps)).resolves.toBe("ignored");

    expect(deps.slack.posts).toHaveLength(0);
    expect(deps.events.seen.size).toBe(0);
  });

  it("ジョブの投入に失敗したら、記録を消して失敗を伝え、例外を投げる（Slack の再送でやり直せる）", async () => {
    const deps = setup();
    deps.queue.failWith = new Error("pubsub down");

    await expect(handleMention(mentionInThread, deps)).rejects.toThrow("pubsub down");

    expect(deps.events.seen.has("Ev001")).toBe(false);
    expect(deps.slack.lastUpdateText()).toBe(ENQUEUE_FAILED_TEXT);

    deps.queue.failWith = undefined;
    await expect(handleMention(mentionInThread, deps)).resolves.toBe("enqueued");
    expect(deps.queue.jobs).toHaveLength(1);
  });

  it("許可していないワークスペースからのイベントは、何も記録せずに無視する", async () => {
    const deps = setup();

    await expect(handleMention({ ...mentionInThread, teamId: "T999" }, deps)).resolves.toBe("forbidden_team");

    expect(deps.events.seen.size).toBe(0);
    expect(deps.limiter.counts.size).toBe(0);
    expect(deps.slack.posts).toHaveLength(0);
    expect(deps.queue.jobs).toHaveLength(0);
  });

  it("1 日の上限を超えたら、ジョブを投入せずにスレッドで断る", async () => {
    const deps = setup({ dailyLimit: 2 });

    await expect(handleMention({ ...mentionInThread, eventId: "Ev1" }, deps)).resolves.toBe("enqueued");
    await expect(handleMention({ ...mentionInThread, eventId: "Ev2" }, deps)).resolves.toBe("enqueued");
    await expect(handleMention({ ...mentionInThread, eventId: "Ev3" }, deps)).resolves.toBe("rate_limited");

    expect(deps.queue.jobs).toHaveLength(2);
    expect(deps.slack.posts.at(-1)?.text).toBe(rateLimitedText(2));
  });

  it("上限はユーザーごとに数える", async () => {
    const deps = setup({ dailyLimit: 1 });

    await handleMention({ ...mentionInThread, eventId: "Ev1", user: "U001" }, deps);
    await expect(handleMention({ ...mentionInThread, eventId: "Ev2", user: "U002" }, deps)).resolves.toBe("enqueued");
  });

  it("Slack の再送は回数に数えない", async () => {
    const deps = setup({ dailyLimit: 1 });

    await handleMention(mentionInThread, deps);
    await expect(handleMention(mentionInThread, deps)).resolves.toBe("duplicate");
    expect([...deps.limiter.counts.values()]).toEqual([1]);
  });

  it("日付が変わると（指定したタイムゾーンで）回数が戻る", async () => {
    let now = new Date("2026-12-06T14:59:00Z"); // 日本時間 12/6 23:59
    const deps = setup({ dailyLimit: 1, now: () => now });

    await expect(handleMention({ ...mentionInThread, eventId: "Ev1" }, deps)).resolves.toBe("enqueued");
    await expect(handleMention({ ...mentionInThread, eventId: "Ev2" }, deps)).resolves.toBe("rate_limited");

    now = new Date("2026-12-06T15:00:00Z"); // 日本時間 12/7 0:00
    await expect(handleMention({ ...mentionInThread, eventId: "Ev3" }, deps)).resolves.toBe("enqueued");
  });
});

describe("localDate", () => {
  it("指定したタイムゾーンの日付を返す", () => {
    expect(localDate(new Date("2026-12-06T15:00:00Z"), "Asia/Tokyo")).toBe("2026-12-07");
    expect(localDate(new Date("2026-12-06T15:00:00Z"), "UTC")).toBe("2026-12-06");
  });
});

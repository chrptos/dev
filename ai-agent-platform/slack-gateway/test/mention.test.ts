import { describe, expect, it } from "vitest";
import { silentLogger } from "../src/logger.js";
import { ENQUEUE_FAILED_TEXT, THINKING_TEXT, handleMention, type MentionInput } from "../src/receiver/mention.js";
import { FakeEventLedger, FakeJobQueue, FakeSlack } from "./fakes.js";

function setup() {
  const deps = { events: new FakeEventLedger(), slack: new FakeSlack(), queue: new FakeJobQueue(), logger: silentLogger };
  return deps;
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
});

import { describe, expect, it } from "vitest";
import { loadReceiverConfig, loadWorkerConfig } from "../src/config.js";

const base = {
  GOOGLE_CLOUD_PROJECT: "p",
  SLACK_BOT_TOKEN: "x",
  SLACK_SIGNING_SECRET: "s",
  PUBSUB_TOPIC: "t",
};

describe("loadReceiverConfig", () => {
  it("ALLOWED_TEAM_IDS をカンマで区切って読み、空白と空の要素を除く", () => {
    const config = loadReceiverConfig({ ...base, ALLOWED_TEAM_IDS: " T001, T002 ,," });
    expect(config.ALLOWED_TEAM_IDS).toEqual(["T001", "T002"]);
    expect(config.DAILY_LIMIT_PER_USER).toBe(50);
    expect(config.LIMIT_TIMEZONE).toBe("Asia/Tokyo");
  });

  it("ALLOWED_TEAM_IDS がないか空なら起動しない（全ワークスペースを許可してしまわないため）", () => {
    expect(() => loadReceiverConfig(base)).toThrow();
    expect(() => loadReceiverConfig({ ...base, ALLOWED_TEAM_IDS: " , " })).toThrow();
  });
});

describe("loadWorkerConfig", () => {
  const worker = { GOOGLE_CLOUD_PROJECT: "p", SLACK_BOT_TOKEN: "x", GEMINI_MODEL: "m" };

  it("RAG_CORPUS がなければ未設定（段階 0 の要約で応答する）", () => {
    expect(loadWorkerConfig(worker).RAG_CORPUS).toBeUndefined();
    expect(loadWorkerConfig({ ...worker, RAG_CORPUS: "  " }).RAG_CORPUS).toBeUndefined();
  });

  it("RAG_CORPUS はコーパスのリソース名の形だけを受け付ける", () => {
    const name = "projects/p/locations/asia-northeast1/ragCorpora/123";
    expect(loadWorkerConfig({ ...worker, RAG_CORPUS: name }).RAG_CORPUS).toBe(name);
    expect(() => loadWorkerConfig({ ...worker, RAG_CORPUS: "123" })).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { loadReceiverConfig } from "../src/config.js";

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

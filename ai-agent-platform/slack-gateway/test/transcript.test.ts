import { describe, expect, it } from "vitest";
import { MAX_MESSAGES, buildTranscript, compareTs } from "../src/worker/transcript.js";

describe("compareTs", () => {
  it("小数部の桁が違っても数値として比べる", () => {
    expect(compareTs("1700000000.000100", "1700000000.000099")).toBe(1);
    expect(compareTs("1700000000.1", "1700000000.100000")).toBe(0);
    expect(compareTs("1699999999.999999", "1700000000.000000")).toBe(-1);
  });
});

describe("buildTranscript", () => {
  it("自分の投稿は「アシスタント」、ほかの bot は「bot」として並べる", () => {
    const t = buildTranscript(
      [
        { ts: "1.000002", botId: "BSELF", text: "前回の要約" },
        { ts: "1.000001", user: "U001", text: "質問" },
        { ts: "1.000003", botId: "BOTHER", text: "通知" },
      ],
      { upToTs: "9.0", selfBotId: "BSELF" },
    );
    expect(t.text).toBe("[<@U001>] 質問\n[アシスタント] 前回の要約\n[bot] 通知");
    expect(t.messageCount).toBe(3);
  });

  it("長いスレッドは新しい方を残して切り詰め、省略したことを書く", () => {
    const messages = Array.from({ length: MAX_MESSAGES + 10 }, (_, i) => ({
      ts: `1.${String(i + 1).padStart(6, "0")}`,
      user: "U001",
      text: `msg${i + 1}`,
    }));
    const t = buildTranscript(messages, { upToTs: "9.0" });
    const lines = t.text.split("\n");

    expect(t.truncated).toBe(true);
    expect(lines[0]).toBe("（これより前の発言は長いため省略）");
    expect(lines).toHaveLength(MAX_MESSAGES + 1);
    expect(lines.at(-1)).toBe(`[<@U001>] msg${MAX_MESSAGES + 10}`);
  });
});

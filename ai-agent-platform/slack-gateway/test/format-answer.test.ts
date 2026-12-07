import { describe, expect, it } from "vitest";
import { MAX_SOURCES, NO_SOURCE_NOTE, escapeSlack, formatAnswer, uniqueSources } from "../src/worker/format-answer.js";

describe("formatAnswer", () => {
  it("出典は検索の結果からだけ作り、本文の後に一覧で付ける", () => {
    const text = formatAnswer({
      text: "有給休暇は年 20 日です。",
      sources: [
        { uri: "https://drive.google.com/file/d/a", title: "就業規則" },
        { uri: "https://drive.google.com/file/d/b", title: "休暇の申請方法" },
      ],
    });
    expect(text).toBe(
      "有給休暇は年 20 日です。\n\n*出典*\n• <https://drive.google.com/file/d/a|就業規則>\n• <https://drive.google.com/file/d/b|休暇の申請方法>",
    );
  });

  it("出典が空なら、根拠が見つからなかったことを添える", () => {
    expect(formatAnswer({ text: "わかりません", sources: [] })).toBe(`わかりません\n\n${NO_SOURCE_NOTE}`);
  });

  it("出典が null（要約）なら本文だけ", () => {
    expect(formatAnswer({ text: " 要約 ", sources: null })).toBe("要約");
  });

  it("タイトルがなければ URI を表示し、http(s) 以外はリンクにしない", () => {
    const text = formatAnswer({
      text: "回答",
      sources: [{ uri: "https://example.test/x" }, { uri: "gs://bucket/doc.pdf", title: "doc" }],
    });
    expect(text).toContain("• <https://example.test/x|https://example.test/x>");
    expect(text).toContain("• doc");
    expect(text).not.toContain("<gs://");
  });

  it("タイトルの記号はエスケープし、リンクの書式を壊させない", () => {
    const text = formatAnswer({ text: "回答", sources: [{ uri: "https://example.test/x", title: "a|b <c> & d" }] });
    expect(text).toContain("• <https://example.test/x|a|b &lt;c&gt; &amp; d>");
  });
});

describe("uniqueSources", () => {
  it("同じ URI はまとめ、最大件数までにする", () => {
    const many = Array.from({ length: MAX_SOURCES + 3 }, (_, i) => ({ uri: `https://example.test/${i}` }));
    const result = uniqueSources([{ uri: "https://example.test/0" }, ...many]);
    expect(result).toHaveLength(MAX_SOURCES);
    expect(result.map((s) => s.uri)).toEqual(many.slice(0, MAX_SOURCES).map((s) => s.uri));
  });
});

describe("escapeSlack", () => {
  it("&、<、> をエスケープする", () => {
    expect(escapeSlack("<a & b>")).toBe("&lt;a &amp; b&gt;");
  });
});

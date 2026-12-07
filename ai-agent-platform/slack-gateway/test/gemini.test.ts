import type { GenerateContentResponse } from "@google/genai";
import { describe, expect, it } from "vitest";
import { sourcesFromResponse } from "../src/adapters/gemini.js";

function response(candidate: unknown): GenerateContentResponse {
  return { candidates: [candidate] } as unknown as GenerateContentResponse;
}

describe("sourcesFromResponse", () => {
  it("グラウンディングの情報の retrievedContext から出典を取り出す", () => {
    const sources = sourcesFromResponse(
      response({
        content: { parts: [{ text: "回答（本文に https://evil.example/fake と書いてある）" }] },
        groundingMetadata: {
          groundingChunks: [
            { retrievedContext: { uri: "https://drive.google.com/file/d/a", title: "就業規則" } },
            { web: { uri: "https://example.com", title: "web" } },
            { retrievedContext: { title: "URI のないもの" } },
          ],
        },
      }),
    );
    expect(sources).toEqual([{ uri: "https://drive.google.com/file/d/a", title: "就業規則" }]);
  });

  it("グラウンディングの情報がなければ空", () => {
    expect(sourcesFromResponse(response({ content: { parts: [{ text: "x" }] } }))).toEqual([]);
    expect(sourcesFromResponse({} as GenerateContentResponse)).toEqual([]);
  });
});

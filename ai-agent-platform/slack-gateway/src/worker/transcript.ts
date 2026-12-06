import type { ThreadMessage } from "../ports.js";

export const MAX_MESSAGES = 200;
export const MAX_CHARS = 50_000;

/** Slack の ts（"1700000000.123456"）を比べる。浮動小数点にせず、整数部と小数部で比べる */
export function compareTs(a: string, b: string): number {
  const [as = "0", af = ""] = a.split(".");
  const [bs = "0", bf = ""] = b.split(".");
  const x = BigInt(as) * 1_000_000n + BigInt(af.padEnd(6, "0").slice(0, 6) || "0");
  const y = BigInt(bs) * 1_000_000n + BigInt(bf.padEnd(6, "0").slice(0, 6) || "0");
  return x < y ? -1 : x > y ? 1 : 0;
}

export interface TranscriptOptions {
  /** メンションしたメッセージの ts。これより後の返信は含めない */
  upToTs: string;
  /** このアプリ自身の bot_id。自分の投稿は「アシスタント」として扱い、新しい指示として扱わない */
  selfBotId?: string;
  /** 受付が投稿した「考え中…」の ts。文脈から除く */
  excludeTs?: string;
}

export interface Transcript {
  text: string;
  messageCount: number;
  truncated: boolean;
}

function speaker(m: ThreadMessage, selfBotId: string | undefined): string {
  if (m.botId && m.botId === selfBotId) return "アシスタント";
  if (m.botId) return "bot";
  return m.user ? `<@${m.user}>` : "不明";
}

/**
 * スレッドのメッセージを、モデルに渡すテキストにする。
 * 長いスレッドは新しい方から MAX_MESSAGES 件・MAX_CHARS 文字までに切り詰める。
 */
export function buildTranscript(messages: ThreadMessage[], options: TranscriptOptions): Transcript {
  const relevant = messages
    .filter((m) => m.ts !== options.excludeTs && compareTs(m.ts, options.upToTs) <= 0)
    .sort((a, b) => compareTs(a.ts, b.ts));

  const lines: string[] = [];
  let chars = 0;
  let truncated = false;
  for (let i = relevant.length - 1; i >= 0; i--) {
    const m = relevant[i];
    if (!m) continue;
    const line = `[${speaker(m, options.selfBotId)}] ${m.text}`;
    if (lines.length >= MAX_MESSAGES || chars + line.length > MAX_CHARS) {
      truncated = true;
      break;
    }
    lines.unshift(line);
    chars += line.length + 1;
  }
  if (truncated) lines.unshift("（これより前の発言は長いため省略）");
  return { text: lines.join("\n"), messageCount: relevant.length, truncated };
}

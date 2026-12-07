import type { Answer, Source } from "../ports.js";

export const MAX_SOURCES = 5;
export const NO_SOURCE_NOTE = "_社内ドキュメントに根拠が見つかりませんでした。上の内容は社内の情報に基づいていない可能性があります。_";

/** Slack の mrkdwn で特別な意味を持つ文字をエスケープする */
export function escapeSlack(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** http(s) 以外の URI（gs:// など）はリンクにしない */
function sourceLine(source: Source): string {
  const title = escapeSlack(source.title?.trim() || source.uri);
  if (/^https?:\/\//i.test(source.uri) && !/[\s<>|]/.test(source.uri)) {
    return `• <${source.uri}|${title}>`;
  }
  return `• ${title}`;
}

/** 同じ URI の出典は 1 つにまとめ、最大 MAX_SOURCES 件にする */
export function uniqueSources(sources: Source[]): Source[] {
  const seen = new Set<string>();
  const result: Source[] = [];
  for (const s of sources) {
    if (!s.uri || seen.has(s.uri)) continue;
    seen.add(s.uri);
    result.push(s);
    if (result.length >= MAX_SOURCES) break;
  }
  return result;
}

/**
 * スレッドに投稿する文面を作る。
 * - sources が null（要約など）：本文だけ
 * - sources が空：本文に「根拠が見つからなかった」を添える
 * - sources がある：本文に出典の一覧を添える（出典は検索の結果からだけ作る）
 */
export function formatAnswer(answer: Answer): string {
  const body = answer.text.trim();
  if (answer.sources === null) return body;
  const sources = uniqueSources(answer.sources);
  if (sources.length === 0) return `${body}\n\n${NO_SOURCE_NOTE}`;
  return `${body}\n\n*出典*\n${sources.map(sourceLine).join("\n")}`;
}

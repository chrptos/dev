import "server-only";

import { headers } from "next/headers";

const EMAIL_HEADER = "x-goog-authenticated-user-email";

/**
 * IAP が付与するヘッダーから利用者のメールアドレスを取り出す。
 * 値は "accounts.google.com:user@example.com" の形式。
 *
 * 注意: このヘッダーは表示・記録用途のみ。IAP を経由しない経路があり得る場合は
 * x-goog-iap-jwt-assertion の署名を検証してから信頼すること（README 参照）。
 */
export async function getIapUserEmail(): Promise<string | null> {
  const value = (await headers()).get(EMAIL_HEADER);
  if (!value) return null;
  const idx = value.indexOf(":");
  return idx >= 0 ? value.slice(idx + 1) : value;
}

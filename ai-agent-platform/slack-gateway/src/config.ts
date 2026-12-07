import { z } from "zod";

const shared = {
  GOOGLE_CLOUD_PROJECT: z.string().min(1),
  SLACK_BOT_TOKEN: z.string().min(1),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  PORT: z.coerce.number().int().positive().default(8080),
};

const receiverSchema = z.object({
  ...shared,
  SLACK_SIGNING_SECRET: z.string().min(1),
  PUBSUB_TOPIC: z.string().min(1),
  /** イベントを受け付ける Slack のワークスペース（team_id）。カンマ区切り。これ以外からのイベントは無視する */
  ALLOWED_TEAM_IDS: z
    .string()
    .transform((s) =>
      s
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0),
    )
    .pipe(z.array(z.string()).min(1, "ALLOWED_TEAM_IDS に 1 つ以上の team_id を指定する")),
  /** 1 人あたりの 1 日の実行回数の上限 */
  DAILY_LIMIT_PER_USER: z.coerce.number().int().min(1).default(50),
  /** 「1 日」を区切るタイムゾーン */
  LIMIT_TIMEZONE: z.string().min(1).default("Asia/Tokyo"),
});

const workerSchema = z.object({
  ...shared,
  GEMINI_MODEL: z.string().min(1),
  /**
   * RAG Engine のコーパスのリソース名（projects/…/locations/…/ragCorpora/…）。
   * 設定されていれば社内 Q&A（段階 1）、なければ段階 0 の要約で応答する
   */
  RAG_CORPUS: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined))
    .pipe(z.string().regex(/^projects\/[^/]+\/locations\/[^/]+\/ragCorpora\/[^/]+$/, "RAG_CORPUS はコーパスのリソース名にする").optional()),
  GOOGLE_CLOUD_LOCATION: z.string().min(1).default("global"),
  MAX_DELIVERY_ATTEMPTS: z.coerce.number().int().min(1).default(5),
});

export type ReceiverConfig = z.infer<typeof receiverSchema>;
export type WorkerConfig = z.infer<typeof workerSchema>;

export function loadReceiverConfig(env: NodeJS.ProcessEnv = process.env): ReceiverConfig {
  return receiverSchema.parse(env);
}

export function loadWorkerConfig(env: NodeJS.ProcessEnv = process.env): WorkerConfig {
  return workerSchema.parse(env);
}

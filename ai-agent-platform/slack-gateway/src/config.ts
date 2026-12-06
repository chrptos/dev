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
});

const workerSchema = z.object({
  ...shared,
  GEMINI_MODEL: z.string().min(1),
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

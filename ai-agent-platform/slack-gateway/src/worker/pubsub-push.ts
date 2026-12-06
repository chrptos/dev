import { z } from "zod";
import { type Job, jobSchema } from "../job.js";

/** Pub/Sub の push 配信の本文。deliveryAttempt はデッドレターを設定した購読でだけ付く */
const pushEnvelopeSchema = z.object({
  message: z.object({
    data: z.string(),
    messageId: z.string().optional(),
  }),
  subscription: z.string().optional(),
  deliveryAttempt: z.number().int().positive().optional(),
});

export interface PushedJob {
  job: Job;
  deliveryAttempt: number;
  messageId?: string;
}

export class InvalidPushError extends Error {}

/** push の本文からジョブを取り出す。形が正しくなければ InvalidPushError（再試行しても直らないので ack する） */
export function parsePush(body: unknown): PushedJob {
  const envelope = pushEnvelopeSchema.safeParse(body);
  if (!envelope.success) throw new InvalidPushError(`invalid push envelope: ${envelope.error.message}`);

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(envelope.data.message.data, "base64").toString("utf8"));
  } catch {
    throw new InvalidPushError("message data is not base64-encoded JSON");
  }
  const job = jobSchema.safeParse(payload);
  if (!job.success) throw new InvalidPushError(`invalid job: ${job.error.message}`);

  return {
    job: job.data,
    deliveryAttempt: envelope.data.deliveryAttempt ?? 1,
    messageId: envelope.data.message.messageId,
  };
}

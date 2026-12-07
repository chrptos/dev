import { type Job, threadKey } from "../job.js";
import type { Logger } from "../logger.js";
import type { Answerer, RunLedger, SlackGateway, ThreadLock } from "../ports.js";
import { formatAnswer } from "./format-answer.js";
import { buildTranscript } from "./transcript.js";

export const WORKING_TEXT = "スレッドを読んで考えています…";
export const FAILED_TEXT = "回答の作成に失敗しました。少し待ってから、もう一度メンションしてください。";
export const EMPTY_TEXT = "スレッドに読み取れる発言がありませんでした。";

export interface WorkerDeps {
  runs: RunLedger;
  lock: ThreadLock;
  slack: SlackGateway;
  answerer: Answerer;
  logger: Logger;
  selfBotId?: string;
  /** Pub/Sub の最大配信回数。最後の配信で失敗したら、スレッドに失敗を伝えて終える */
  maxAttempts: number;
  /** ロックの期限。1 回の実行の上限（10 分）より少し長くする */
  lockTtlMs: number;
}

/**
 * - done: 処理を終えた（成功、または最後の配信で失敗を伝えた）。Pub/Sub に ack する
 * - duplicate: すでに処理済み（重複配信）。ack する
 * - busy: 同じスレッドの別の依頼を処理中。ack せず、Pub/Sub の再試行で後からやり直す
 */
export type JobOutcome = "done" | "duplicate" | "busy";

/**
 * ワーカーの処理（段階 1：スレッドの質問に社内ドキュメントをもとに答える。RAG Engine が未設定なら段階 0 の要約）。
 * 失敗したら例外を投げ、Pub/Sub の再試行に任せる。ただし最後の配信では、失敗をスレッドに伝えて done を返す。
 */
export async function processJob(job: Job, deliveryAttempt: number, deps: WorkerDeps): Promise<JobOutcome> {
  const { runs, lock, slack, answerer, logger } = deps;
  const fields = { jobId: job.jobId, channel: job.channel, threadTs: job.threadTs, user: job.user, deliveryAttempt };

  if (await runs.isFinished(job.jobId)) {
    logger.info("job already finished", fields);
    return "duplicate";
  }

  const key = threadKey(job);
  if (!(await lock.acquire(key, job.jobId, deps.lockTtlMs))) {
    logger.info("thread is busy; will retry", fields);
    return "busy";
  }

  try {
    await slack.update(job.channel, job.progressTs, WORKING_TEXT);
    const messages = await slack.threadMessages(job.channel, job.threadTs);
    const transcript = buildTranscript(messages, {
      upToTs: job.mentionTs,
      selfBotId: deps.selfBotId,
      excludeTs: job.progressTs,
    });

    let reply = EMPTY_TEXT;
    let sourceCount: number | null = null;
    if (transcript.messageCount > 0) {
      const answer = await answerer.answer(transcript.text);
      reply = formatAnswer(answer);
      sourceCount = answer.sources?.length ?? null;
    }
    await slack.update(job.channel, job.progressTs, reply);
    await runs.finish(job, "succeeded");
    logger.info("job succeeded", {
      ...fields,
      messageCount: transcript.messageCount,
      truncated: transcript.truncated,
      sourceCount,
    });
    return "done";
  } catch (error) {
    if (deliveryAttempt < deps.maxAttempts) {
      logger.warn("job failed; will retry", { ...fields, error });
      throw error;
    }
    logger.error("job failed on the last attempt", { ...fields, error });
    await slack
      .update(job.channel, job.progressTs, FAILED_TEXT)
      .catch((e: unknown) => logger.error("failed to post failure message", { ...fields, error: e }));
    await runs.finish(job, "failed", error instanceof Error ? error.message : String(error));
    return "done";
  } finally {
    await lock.release(key, job.jobId).catch((e: unknown) => logger.error("failed to release lock", { ...fields, error: e }));
  }
}

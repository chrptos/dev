import type { Job } from "../job.js";
import type { Logger } from "../logger.js";
import type { EventLedger, JobQueue, SlackGateway } from "../ports.js";

export const THINKING_TEXT = "考え中…";
export const ENQUEUE_FAILED_TEXT = "受け付けに失敗しました。少し待ってから、もう一度メンションしてください。";

export interface MentionInput {
  eventId: string;
  teamId: string;
  channel: string;
  ts: string;
  threadTs?: string;
  user?: string;
  botId?: string;
}

export interface MentionDeps {
  events: EventLedger;
  slack: SlackGateway;
  queue: JobQueue;
  logger: Logger;
}

export type MentionOutcome = "enqueued" | "duplicate" | "ignored";

/**
 * app_mention を受けたときの受付の処理。重い処理はせず、ワーカーに渡すだけ（ADR 0001）。
 * 1. bot からのメンションは無視する（bot 同士の無限ループを防ぐ）
 * 2. event_id で重複を除外する（Slack の再送）
 * 3. スレッドに「考え中…」を投稿する
 * 4. ジョブを Pub/Sub に入れる
 * 3 か 4 で失敗したら記録を消して例外を投げ、Slack の再送で処理し直せるようにする。
 */
export async function handleMention(input: MentionInput, deps: MentionDeps): Promise<MentionOutcome> {
  const { events, slack, queue, logger } = deps;
  const fields = { eventId: input.eventId, channel: input.channel, user: input.user };

  if (input.botId || !input.user) {
    logger.info("ignored mention from a bot", fields);
    return "ignored";
  }

  if (!(await events.markSeen(input.eventId))) {
    logger.info("duplicate mention event", fields);
    return "duplicate";
  }

  const threadTs = input.threadTs ?? input.ts;
  let progressTs: string | undefined;
  try {
    progressTs = await slack.postInThread(input.channel, threadTs, THINKING_TEXT);
    const job: Job = {
      jobId: input.eventId,
      teamId: input.teamId,
      channel: input.channel,
      threadTs,
      mentionTs: input.ts,
      user: input.user,
      progressTs,
    };
    await queue.enqueue(job);
    logger.info("enqueued mention job", { ...fields, threadTs });
    return "enqueued";
  } catch (error) {
    logger.error("failed to accept mention", { ...fields, error });
    await events.forget(input.eventId).catch((e: unknown) => logger.error("failed to forget event", { ...fields, error: e }));
    if (progressTs) {
      await slack
        .update(input.channel, progressTs, ENQUEUE_FAILED_TEXT)
        .catch((e: unknown) => logger.error("failed to post failure message", { ...fields, error: e }));
    }
    throw error;
  }
}

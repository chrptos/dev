import type { Job } from "../job.js";
import type { Logger } from "../logger.js";
import type { EventLedger, JobQueue, SlackGateway, UsageLimiter } from "../ports.js";

export const THINKING_TEXT = "考え中…";
export const ENQUEUE_FAILED_TEXT = "受け付けに失敗しました。少し待ってから、もう一度メンションしてください。";
export function rateLimitedText(limit: number): string {
  return `今日の利用回数の上限（${limit} 回）に達しました。明日また使ってください。`;
}

export interface MentionInput {
  eventId: string;
  teamId: string;
  channel: string;
  ts: string;
  threadTs?: string;
  user?: string;
  botId?: string;
}

export interface MentionPolicy {
  /** イベントを受け付けるワークスペース（team_id） */
  allowedTeamIds: ReadonlySet<string>;
  /** 1 人あたりの 1 日の実行回数の上限 */
  dailyLimit: number;
  /** 「1 日」を区切るタイムゾーン（例: Asia/Tokyo） */
  timeZone: string;
  now: () => Date;
}

export interface MentionDeps {
  events: EventLedger;
  slack: SlackGateway;
  queue: JobQueue;
  limiter: UsageLimiter;
  policy: MentionPolicy;
  logger: Logger;
}

export type MentionOutcome = "enqueued" | "duplicate" | "ignored" | "forbidden_team" | "rate_limited";

/** タイムゾーンでの日付（YYYY-MM-DD） */
export function localDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/**
 * app_mention を受けたときの受付の処理。重い処理はせず、ワーカーに渡すだけ（ADR 0001）。
 * 1. bot からのメンションは無視する（bot 同士の無限ループを防ぐ）
 * 2. 許可していないワークスペースからのイベントは無視する（何も記録しない）
 * 3. event_id で重複を除外する（Slack の再送）
 * 4. ユーザーごとの 1 日の回数を数え、上限を超えていたらスレッドで断る（再送で二重に数えないよう、重複除外の後）
 * 5. スレッドに「考え中…」を投稿する
 * 6. ジョブを Pub/Sub に入れる
 * 5 か 6 で失敗したら記録を消して例外を投げ、Slack の再送で処理し直せるようにする。
 * このとき 4 で数えた回数は戻さない（失敗はまれで、1 回多く数えても害が小さいため）。
 */
export async function handleMention(input: MentionInput, deps: MentionDeps): Promise<MentionOutcome> {
  const { events, slack, queue, limiter, policy, logger } = deps;
  const fields = { eventId: input.eventId, channel: input.channel, user: input.user };

  if (input.botId || !input.user) {
    logger.info("ignored mention from a bot", fields);
    return "ignored";
  }

  if (!policy.allowedTeamIds.has(input.teamId)) {
    logger.warn("ignored mention from a workspace that is not allowed", { ...fields, teamId: input.teamId });
    return "forbidden_team";
  }

  if (!(await events.markSeen(input.eventId))) {
    logger.info("duplicate mention event", fields);
    return "duplicate";
  }

  const threadTs = input.threadTs ?? input.ts;

  const usageKey = `${input.teamId}:${input.user}:${localDate(policy.now(), policy.timeZone)}`;
  const usage = await limiter.tryConsume(usageKey, policy.dailyLimit);
  if (!usage.allowed) {
    logger.warn("user reached the daily limit", { ...fields, limit: policy.dailyLimit });
    await slack.postInThread(input.channel, threadTs, rateLimitedText(policy.dailyLimit));
    return "rate_limited";
  }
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

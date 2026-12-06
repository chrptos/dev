import { z } from "zod";

/**
 * 受付からワーカーに Pub/Sub で渡すジョブ。
 * jobId は Slack の event_id。受付とワーカーの重複除外のキーを兼ねる。
 */
export const jobSchema = z.object({
  jobId: z.string().min(1),
  teamId: z.string().min(1),
  channel: z.string().min(1),
  /** スレッドの親メッセージの ts。チャンネル直下でのメンションなら、そのメッセージの ts */
  threadTs: z.string().min(1),
  /** メンションしたメッセージの ts。これより後のスレッドの返信は文脈に含めない */
  mentionTs: z.string().min(1),
  /** 呼び出した人の Slack ユーザー ID */
  user: z.string().min(1),
  /** 受付が投稿した「考え中…」のメッセージの ts。ワーカーが書き換える */
  progressTs: z.string().min(1),
});

export type Job = z.infer<typeof jobSchema>;

export function threadKey(job: Pick<Job, "teamId" | "channel" | "threadTs">): string {
  return `${job.teamId}:${job.channel}:${job.threadTs}`;
}

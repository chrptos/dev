import { Firestore } from "@google-cloud/firestore";
import { PubSub } from "@google-cloud/pubsub";
import { App, LogLevel } from "@slack/bolt";
import { WebClient } from "@slack/web-api";
import { FirestoreEventLedger, FirestoreUsageLimiter } from "../adapters/firestore.js";
import { PubSubJobQueue } from "../adapters/pubsub.js";
import { SlackWebGateway } from "../adapters/slack.js";
import { loadReceiverConfig } from "../config.js";
import { createLogger } from "../logger.js";
import { handleMention } from "./mention.js";

const config = loadReceiverConfig();
const logger = createLogger(config.LOG_LEVEL);

const firestore = new Firestore({ projectId: config.GOOGLE_CLOUD_PROJECT });

const deps = {
  events: new FirestoreEventLedger(firestore),
  limiter: new FirestoreUsageLimiter(firestore),
  policy: {
    allowedTeamIds: new Set(config.ALLOWED_TEAM_IDS),
    dailyLimit: config.DAILY_LIMIT_PER_USER,
    timeZone: config.LIMIT_TIMEZONE,
    now: () => new Date(),
  },
  slack: new SlackWebGateway(new WebClient(config.SLACK_BOT_TOKEN)),
  queue: new PubSubJobQueue(new PubSub({ projectId: config.GOOGLE_CLOUD_PROJECT }).topic(config.PUBSUB_TOPIC)),
  logger,
};

const app = new App({
  token: config.SLACK_BOT_TOKEN,
  signingSecret: config.SLACK_SIGNING_SECRET,
  port: config.PORT,
  logLevel: config.LOG_LEVEL === "debug" ? LogLevel.DEBUG : LogLevel.INFO,
  // 「考え中…」の投稿とジョブの投入を終えてから Slack に応答する。
  // Cloud Run では応答後に CPU が絞られるため、応答前に処理を終わらせる。
  // 処理は 1 秒程度で終わる想定。3 秒を超えて Slack が再送しても、event_id の重複除外で捨てる。
  processBeforeResponse: true,
  // 動作確認用。Cloud Run では /healthz など末尾が z のパスの一部は予約されていてアプリまで届かないので、/health にする
  customRoutes: [
    {
      path: "/health",
      method: "GET",
      handler: (_req, res) => {
        res.writeHead(200).end("ok");
      },
    },
  ],
});

app.event("app_mention", async ({ event, body }) => {
  const teamId = body.team_id ?? event.team;
  if (!teamId) throw new Error("app_mention without team id");
  await handleMention(
    {
      eventId: body.event_id,
      teamId,
      channel: event.channel,
      ts: event.ts,
      threadTs: event.thread_ts,
      user: event.user,
      botId: event.bot_id,
    },
    deps,
  );
});

await app.start();
logger.info("receiver started", { port: config.PORT });

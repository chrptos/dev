import { Firestore } from "@google-cloud/firestore";
import { GoogleGenAI } from "@google/genai";
import { WebClient } from "@slack/web-api";
import { FirestoreRunLedger, FirestoreThreadLock } from "../adapters/firestore.js";
import { GeminiSummarizer } from "../adapters/gemini.js";
import { SlackWebGateway } from "../adapters/slack.js";
import { loadWorkerConfig } from "../config.js";
import { createLogger } from "../logger.js";
import { createWorkerServer } from "./server.js";

const config = loadWorkerConfig();
const logger = createLogger(config.LOG_LEVEL);

const firestore = new Firestore({ projectId: config.GOOGLE_CLOUD_PROJECT });
const slackClient = new WebClient(config.SLACK_BOT_TOKEN);

// 自分の投稿を「アシスタント」として見分けるため、起動時に bot_id を調べておく
const auth = await slackClient.auth.test();

const server = createWorkerServer({
  runs: new FirestoreRunLedger(firestore),
  lock: new FirestoreThreadLock(firestore),
  slack: new SlackWebGateway(slackClient),
  summarizer: new GeminiSummarizer(
    new GoogleGenAI({ vertexai: true, project: config.GOOGLE_CLOUD_PROJECT, location: config.GOOGLE_CLOUD_LOCATION }),
    config.GEMINI_MODEL,
  ),
  logger,
  selfBotId: auth.bot_id,
  maxAttempts: config.MAX_DELIVERY_ATTEMPTS,
  lockTtlMs: 11 * 60 * 1000,
});

server.listen(config.PORT, () => {
  logger.info("worker started", { port: config.PORT, botId: auth.bot_id });
});

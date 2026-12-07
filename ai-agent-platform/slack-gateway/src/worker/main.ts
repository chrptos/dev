import { Firestore } from "@google-cloud/firestore";
import { GoogleGenAI } from "@google/genai";
import { WebClient } from "@slack/web-api";
import { FirestoreRunLedger, FirestoreThreadLock } from "../adapters/firestore.js";
import { GeminiRagAnswerer, GeminiSummarizer } from "../adapters/gemini.js";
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

const ai = new GoogleGenAI({ vertexai: true, project: config.GOOGLE_CLOUD_PROJECT, location: config.GOOGLE_CLOUD_LOCATION });
// RAG Engine のコーパスが設定されていれば社内 Q&A（段階 1）、なければ段階 0 の要約
const answerer = config.RAG_CORPUS
  ? new GeminiRagAnswerer(ai, config.GEMINI_MODEL, config.RAG_CORPUS)
  : new GeminiSummarizer(ai, config.GEMINI_MODEL);

const server = createWorkerServer({
  runs: new FirestoreRunLedger(firestore),
  lock: new FirestoreThreadLock(firestore),
  slack: new SlackWebGateway(slackClient),
  answerer,
  logger,
  selfBotId: auth.bot_id,
  maxAttempts: config.MAX_DELIVERY_ATTEMPTS,
  lockTtlMs: 11 * 60 * 1000,
});

server.listen(config.PORT, () => {
  logger.info("worker started", { port: config.PORT, botId: auth.bot_id, mode: config.RAG_CORPUS ? "qa" : "summary" });
});

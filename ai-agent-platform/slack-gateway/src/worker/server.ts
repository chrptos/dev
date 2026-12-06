import { createServer, type IncomingMessage, type Server } from "node:http";
import { type WorkerDeps, processJob } from "./process-job.js";
import { InvalidPushError, parsePush } from "./pubsub-push.js";

const MAX_BODY_BYTES = 1024 * 1024;

/**
 * push 配信 1 件を処理し、返す HTTP ステータスを決める。
 * Pub/Sub は 2xx を ack とみなし、それ以外は再試行する（上限に達したらデッドレターへ）。
 */
export async function handlePush(body: unknown, deps: WorkerDeps): Promise<number> {
  let pushed;
  try {
    pushed = parsePush(body);
  } catch (error) {
    if (error instanceof InvalidPushError) {
      // 形の壊れたメッセージは再試行しても直らないので ack する
      deps.logger.error("dropped invalid push message", { error });
      return 204;
    }
    throw error;
  }

  try {
    const outcome = await processJob(pushed.job, pushed.deliveryAttempt, deps);
    return outcome === "busy" ? 429 : 204;
  } catch {
    return 500;
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    size += buf.length;
    if (size > MAX_BODY_BYTES) throw new InvalidPushError("request body too large");
    chunks.push(buf);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new InvalidPushError("request body is not JSON");
  }
}

/**
 * ワーカーの HTTP サーバー。Cloud Run の IAM 認証（Pub/Sub の push サブスクリプションの OIDC トークン）で守る前提で、
 * アプリの中では呼び出し元を検証しない。外部に公開しないこと（design.md 6.2）。
 */
export function createWorkerServer(deps: WorkerDeps): Server {
  return createServer((req, res) => {
    // Cloud Run では /healthz など末尾が z のパスの一部は予約されていてアプリまで届かないので、/health にする
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200).end("ok");
      return;
    }
    if (req.method !== "POST" || req.url !== "/pubsub") {
      res.writeHead(404).end();
      return;
    }
    readJson(req)
      .then((body) => handlePush(body, deps))
      .catch((error: unknown) => {
        deps.logger.error("failed to read push request", { error });
        return error instanceof InvalidPushError ? 400 : 500;
      })
      .then((status) => {
        res.writeHead(status).end();
      })
      .catch(() => {
        res.destroy();
      });
  });
}

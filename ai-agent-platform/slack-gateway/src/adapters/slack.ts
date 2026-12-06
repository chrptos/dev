import type { WebClient } from "@slack/web-api";
import type { SlackGateway, ThreadMessage } from "../ports.js";

export class SlackWebGateway implements SlackGateway {
  constructor(private readonly client: WebClient) {}

  async postInThread(channel: string, threadTs: string, text: string): Promise<string> {
    const res = await this.client.chat.postMessage({ channel, thread_ts: threadTs, text });
    if (!res.ts) throw new Error("chat.postMessage returned no ts");
    return res.ts;
  }

  async update(channel: string, ts: string, text: string): Promise<void> {
    await this.client.chat.update({ channel, ts, text });
  }

  async threadMessages(channel: string, threadTs: string): Promise<ThreadMessage[]> {
    const messages: ThreadMessage[] = [];
    let cursor: string | undefined;
    do {
      const res = await this.client.conversations.replies({ channel, ts: threadTs, cursor, limit: 200 });
      for (const m of res.messages ?? []) {
        if (!m.ts) continue;
        messages.push({ ts: m.ts, user: m.user, botId: m.bot_id, text: m.text ?? "" });
      }
      cursor = res.response_metadata?.next_cursor || undefined;
    } while (cursor);
    return messages;
  }
}

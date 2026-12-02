import type { NextRequest } from "next/server";

import { getIapUserEmail } from "@/lib/iap";
import { createTodo, listTodos } from "@/todos/repository";
import { createTodoSchema } from "@/todos/validation";

import { badRequest, readJson } from "@/lib/http";

// REST API。Agent など UI 以外のクライアントからの動作確認用。

export async function GET() {
  return Response.json(await listTodos());
}

export async function POST(req: NextRequest) {
  const parsed = createTodoSchema.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(parsed.error);
  const todo = await createTodo(parsed.data, await getIapUserEmail());
  return Response.json(todo, { status: 201 });
}

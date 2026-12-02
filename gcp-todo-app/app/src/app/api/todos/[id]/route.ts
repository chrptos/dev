import type { NextRequest } from "next/server";

import { deleteTodo, getTodo, updateTodo } from "@/todos/repository";
import { todoIdSchema, updateTodoSchema } from "@/todos/validation";

import { badRequest, notFound, readJson } from "@/lib/http";

type Ctx = RouteContext<"/api/todos/[id]">;

async function parseId(ctx: Ctx) {
  return todoIdSchema.safeParse((await ctx.params).id);
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id.success) return notFound();
  const todo = await getTodo(id.data);
  return todo ? Response.json(todo) : notFound();
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id.success) return notFound();
  const parsed = updateTodoSchema.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(parsed.error);
  const todo = await updateTodo(id.data, parsed.data);
  return todo ? Response.json(todo) : notFound();
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id.success) return notFound();
  return (await deleteTodo(id.data)) ? new Response(null, { status: 204 }) : notFound();
}

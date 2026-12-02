import "server-only";

import { desc, eq } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db/client";
import { todos, type Todo } from "@/db/schema";

import type { CreateTodoInput, UpdateTodoInput } from "./validation";

// DB アクセスは常にリクエスト時に行う（ビルド時のプリレンダーでは DB に触らない）

export async function listTodos(): Promise<Todo[]> {
  await connection();
  const db = await getDb();
  return db.select().from(todos).orderBy(desc(todos.createdAt));
}

export async function getTodo(id: string): Promise<Todo | undefined> {
  await connection();
  const db = await getDb();
  const [row] = await db.select().from(todos).where(eq(todos.id, id));
  return row;
}

export async function createTodo(input: CreateTodoInput, createdBy: string | null): Promise<Todo> {
  const db = await getDb();
  const [row] = await db.insert(todos).values({ title: input.title, createdBy }).returning();
  return row;
}

export async function updateTodo(id: string, input: UpdateTodoInput): Promise<Todo | undefined> {
  const db = await getDb();
  const [row] = await db.update(todos).set(input).where(eq(todos.id, id)).returning();
  return row;
}

export async function deleteTodo(id: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db.delete(todos).where(eq(todos.id, id)).returning({ id: todos.id });
  return rows.length > 0;
}

export async function pingDb(): Promise<void> {
  await connection();
  const db = await getDb();
  await db.execute("select 1");
}

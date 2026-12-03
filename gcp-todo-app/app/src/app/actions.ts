"use server";

import { refresh } from "next/cache";

import { getIapUserEmail } from "@/lib/iap";
import { createTodo, deleteTodo, updateTodo } from "@/todos/repository";
import { createTodoSchema, todoIdSchema, updateTodoSchema } from "@/todos/validation";

// Server Action は直接 POST でも呼べる。認可は Cloud Run の前段（IAP / IAM）で行う前提。

export async function createTodoAction(formData: FormData): Promise<void> {
  const input = createTodoSchema.parse({ title: formData.get("title") });
  await createTodo(input, await getIapUserEmail());
  refresh();
}

export async function updateTitleAction(formData: FormData): Promise<void> {
  const id = todoIdSchema.parse(formData.get("id"));
  const input = updateTodoSchema.parse({ title: formData.get("title") });
  await updateTodo(id, input);
  refresh();
}

export async function toggleTodoAction(formData: FormData): Promise<void> {
  const id = todoIdSchema.parse(formData.get("id"));
  const completed = formData.get("completed") === "true";
  await updateTodo(id, { completed });
  refresh();
}

export async function deleteTodoAction(formData: FormData): Promise<void> {
  const id = todoIdSchema.parse(formData.get("id"));
  await deleteTodo(id);
  refresh();
}

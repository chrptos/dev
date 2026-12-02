import { z } from "zod";

const title = z.string().trim().min(1, "タイトルを入力してください").max(200, "200文字以内で入力してください");

export const createTodoSchema = z.object({ title });

export const updateTodoSchema = z
  .object({ title: title.optional(), completed: z.boolean().optional() })
  .refine((v) => v.title !== undefined || v.completed !== undefined, {
    message: "title か completed のどちらかを指定してください",
  });

export const todoIdSchema = z.uuid();

export type CreateTodoInput = z.infer<typeof createTodoSchema>;
export type UpdateTodoInput = z.infer<typeof updateTodoSchema>;

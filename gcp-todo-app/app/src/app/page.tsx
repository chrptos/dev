import { Suspense } from "react";

import { getIapUserEmail } from "@/lib/iap";
import { listTodos } from "@/todos/repository";

import { createTodoAction, deleteTodoAction, toggleTodoAction, updateTitleAction } from "./actions";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <header className="mb-8 flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Todo</h1>
        <Suspense fallback={null}>
          <CurrentUser />
        </Suspense>
      </header>

      <form action={createTodoAction} className="mb-6 flex gap-2">
        <input
          name="title"
          required
          maxLength={200}
          placeholder="やることを入力"
          aria-label="新しい Todo"
          className="flex-1 rounded border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"
        />
        <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">
          追加
        </button>
      </form>

      <Suspense fallback={<p className="text-zinc-500">読み込み中…</p>}>
        <TodoList />
      </Suspense>
    </main>
  );
}

async function CurrentUser() {
  const email = await getIapUserEmail();
  return (
    <p className="text-sm text-zinc-500" data-testid="current-user">
      {email ? `IAP user: ${email}` : "IAP user: (none)"}
    </p>
  );
}

async function TodoList() {
  const todos = await listTodos();

  if (todos.length === 0) {
    return <p className="text-zinc-500">Todo はまだありません。</p>;
  }

  return (
    <ul className="divide-y divide-zinc-200 rounded border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {todos.map((todo) => (
        <li key={todo.id} className="flex items-center gap-2 px-3 py-2">
          <form action={toggleTodoAction}>
            <input type="hidden" name="id" value={todo.id} />
            <input type="hidden" name="completed" value={String(!todo.completed)} />
            <button
              type="submit"
              aria-label={todo.completed ? "未完了に戻す" : "完了にする"}
              className="h-5 w-5 rounded border border-zinc-400 text-xs leading-none"
            >
              {todo.completed ? "✓" : ""}
            </button>
          </form>

          <form action={updateTitleAction} className="flex flex-1 gap-2">
            <input type="hidden" name="id" value={todo.id} />
            <input
              name="title"
              defaultValue={todo.title}
              required
              maxLength={200}
              aria-label="タイトル"
              className={`flex-1 bg-transparent px-1 py-1 ${todo.completed ? "text-zinc-400 line-through" : ""}`}
            />
            <button type="submit" className="text-sm text-blue-600 hover:underline">
              保存
            </button>
          </form>

          <form action={deleteTodoAction}>
            <input type="hidden" name="id" value={todo.id} />
            <button type="submit" className="text-sm text-red-600 hover:underline">
              削除
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

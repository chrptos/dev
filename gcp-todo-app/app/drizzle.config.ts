import { defineConfig } from "drizzle-kit";

// マイグレーション SQL の生成（npm run db:generate）にだけ使う。
// 適用は scripts/migrate.mjs（Cloud Run Jobs と同じ経路）で行う。
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});

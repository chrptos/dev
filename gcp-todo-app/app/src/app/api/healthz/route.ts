import { connection } from "next/server";

// liveness: プロセスが応答できるかだけを見る（DB には触らない）
export async function GET() {
  await connection();
  return Response.json({ status: "ok" });
}

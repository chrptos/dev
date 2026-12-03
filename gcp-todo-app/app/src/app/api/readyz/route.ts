import { pingDb } from "@/todos/repository";

// readiness: DB まで疎通できるか（VPC / Cloud SQL / IAM DB 認証の確認用）
export async function GET() {
  try {
    await pingDb();
    return Response.json({ status: "ok", db: "ok" });
  } catch (err) {
    console.error("readiness check failed", err);
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
}

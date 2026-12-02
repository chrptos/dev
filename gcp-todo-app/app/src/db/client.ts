import "server-only";

import { AuthTypes, Connector, IpAddressTypes } from "@google-cloud/cloud-sql-connector";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";

import * as schema from "./schema";

type Db = NodePgDatabase<typeof schema>;

/**
 * 接続方法は環境変数で切り替える。
 *
 * - ローカル: DATABASE_URL（docker compose の Postgres）
 * - Cloud Run: INSTANCE_CONNECTION_NAME を設定すると Cloud SQL Node.js Connector 経由で
 *   プライベート IP に接続する。DB_IAM_AUTH=true なら IAM データベース認証（パスワード不要）。
 */
async function createPool(): Promise<Pool> {
  const base: PoolConfig = { max: Number(process.env.DB_POOL_MAX ?? 5) };

  const instanceConnectionName = process.env.INSTANCE_CONNECTION_NAME;
  if (!instanceConnectionName) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL または INSTANCE_CONNECTION_NAME を設定してください");
    }
    return new Pool({ ...base, connectionString });
  }

  const iamAuth = process.env.DB_IAM_AUTH === "true";
  const connector = new Connector();
  const clientOpts = await connector.getOptions({
    instanceConnectionName,
    ipType: (process.env.DB_IP_TYPE as IpAddressTypes | undefined) ?? IpAddressTypes.PRIVATE,
    authType: iamAuth ? AuthTypes.IAM : AuthTypes.PASSWORD,
  });

  return new Pool({
    ...base,
    ...clientOpts,
    user: requireEnv("DB_USER"),
    password: iamAuth ? undefined : requireEnv("DB_PASSWORD"),
    database: requireEnv("DB_NAME"),
  });
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

// dev の HMR でプールが増えないよう globalThis に保持する
const globalForDb = globalThis as unknown as { __todoDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  globalForDb.__todoDb ??= createPool()
    .then((pool) => drizzle(pool, { schema }))
    .catch((err) => {
      globalForDb.__todoDb = undefined;
      throw err;
    });
  return globalForDb.__todoDb;
}

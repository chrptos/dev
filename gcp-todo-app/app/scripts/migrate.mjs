// マイグレーションを適用する。ローカルでも Cloud Run Jobs でも同じスクリプトを使う。
//
// 接続先は src/db/client.ts と同じ環境変数で決まる:
//   - DATABASE_URL（ローカル）
//   - INSTANCE_CONNECTION_NAME + DB_USER + DB_NAME (+ DB_PASSWORD | DB_IAM_AUTH=true)
//
// APP_DB_USER を指定すると、アプリ用ユーザー（IAM サービスアカウント）に
// public スキーマのテーブルへの DML 権限を付与する。
import { AuthTypes, Connector, IpAddressTypes } from "@google-cloud/cloud-sql-connector";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import path from "node:path";
import { fileURLToPath } from "node:url";

const migrationsFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../drizzle");

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function createPool() {
  const instanceConnectionName = process.env.INSTANCE_CONNECTION_NAME;
  if (!instanceConnectionName) {
    return { pool: new pg.Pool({ connectionString: requireEnv("DATABASE_URL"), max: 1 }) };
  }
  const iamAuth = process.env.DB_IAM_AUTH === "true";
  const connector = new Connector();
  const clientOpts = await connector.getOptions({
    instanceConnectionName,
    ipType: process.env.DB_IP_TYPE ?? IpAddressTypes.PRIVATE,
    authType: iamAuth ? AuthTypes.IAM : AuthTypes.PASSWORD,
  });
  const pool = new pg.Pool({
    ...clientOpts,
    max: 1,
    user: requireEnv("DB_USER"),
    password: iamAuth ? undefined : requireEnv("DB_PASSWORD"),
    database: requireEnv("DB_NAME"),
  });
  return { pool, connector };
}

async function grantToAppUser(pool, appUser) {
  const role = pg.escapeIdentifier(appUser);
  const statements = [
    `GRANT USAGE ON SCHEMA public TO ${role}`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${role}`,
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${role}`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${role}`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${role}`,
  ];
  for (const sql of statements) await pool.query(sql);
  console.log(`granted DML privileges to ${appUser}`);
}

async function main() {
  const { pool, connector } = await createPool();
  try {
    console.log(`applying migrations from ${migrationsFolder}`);
    await migrate(drizzle(pool), { migrationsFolder });
    console.log("migrations applied");

    const appUser = process.env.APP_DB_USER;
    if (appUser) await grantToAppUser(pool, appUser);
  } finally {
    await pool.end();
    connector?.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

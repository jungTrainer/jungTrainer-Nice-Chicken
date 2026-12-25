import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { createApp, type Deps } from "../src/app.ts";
import { migrate, pgDb, type Db, type Row } from "../src/db.ts";
import { dbLimiter } from "../src/limits.ts";
import { mockVerifier } from "../src/purchases.ts";

export const MIGRATIONS = join(import.meta.dirname, "../migrations");
/** TEST_DATABASE_URL이 있으면 진짜 Postgres(새 스키마), 없으면 메모리 Postgres로 돌린다. */
export const realPg = process.env["TEST_DATABASE_URL"];
export async function testDb(): Promise<Db> {
  if (realPg) {
    const admin = pgDb(realPg, 1), name = "t_" + randomUUID().replaceAll("-", "");
    await admin.exec(`CREATE DATABASE ${name}`); await admin.close();
    const db = pgDb(realPg.replace(/\/[^/]*$/, `/${name}`), 10);
    await migrate(db, MIGRATIONS);
    const close = db.close;
    db.close = async () => { await close(); const a = pgDb(realPg, 1); await a.exec(`DROP DATABASE IF EXISTS ${name}`); await a.close(); };
    return db;
  }
  const lite = new PGlite();
  const db: Db = {
    query: async <T extends Row>(t: string, p: unknown[] = []) => (await lite.query<T>(t, p)).rows,
    tx: (run) => lite.transaction((x) => run({ query: async <T extends Row>(t: string, p: unknown[] = []) => (await x.query<T>(t, p)).rows, exec: async (s) => { await x.exec(s); } })) as never,
    exec: async (s) => { await lite.exec(s); },
    close: () => lite.close(),
  };
  await migrate(db, MIGRATIONS);
  return db;
}
export function client(db: Db, over: Partial<Deps> = {}) {
  const app = createApp({ db, limiter: dbLimiter(db), verifiers: { mock: mockVerifier }, origins: ["https://app.example"], ...over });
  return async (method: string, path: string, opts: { token?: string | undefined; body?: unknown; headers?: Record<string, string> } = {}) => {
    const init: RequestInit = { method, headers: { ...(opts.body !== undefined ? { "content-type": "application/json" } : {}), ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...opts.headers } };
    if (opts.body !== undefined) init.body = typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body);
    const res = await app.request(path, init);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, json: (await res.json()) as any, headers: res.headers };
  };
}

// DB는 이 작은 창구로만 쓴다. 운영은 pg, 테스트는 PGlite(메모리 Postgres)로 같은 SQL을 돌린다.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

export type Row = Record<string, unknown>;
export interface Sql { query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]> }
export interface Db extends Sql {
  tx<T>(run: (sql: Sql) => Promise<T>): Promise<T>;
  exec(script: string): Promise<void>;
  close(): Promise<void>;
}

export function pgDb(connectionString: string, max = 10): Db {
  const pool = new pg.Pool({ connectionString, max, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000, statement_timeout: 10_000 });
  pool.on("error", (e) => console.error(JSON.stringify({ level: "error", msg: "db pool", error: e.message })));
  const wrap = (c: { query(t: string, p?: unknown[]): Promise<{ rows: Row[] }> }): Sql => ({
    query: async <T extends Row>(text: string, params: unknown[] = []) => (await c.query(text, params)).rows as T[],
  });
  return {
    ...wrap(pool),
    async tx(run) {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const out = await run(wrap(c));
        await c.query("COMMIT");
        return out;
      } catch (e) {
        await c.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    exec: async (script) => { await pool.query(script); },
    close: () => pool.end(),
  };
}

/** migrations 폴더의 SQL을 번호 순서로 한 번씩만 적용한다. */
export async function migrate(db: Db, dir: string): Promise<string[]> {
  await db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await db.query<{ name: string }>("SELECT name FROM schema_migrations")).map((r) => r.name));
  const applied: string[] = [];
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await db.exec(`BEGIN;\nSELECT pg_advisory_xact_lock(72014);\n${readFileSync(join(dir, name), "utf8")}\nINSERT INTO schema_migrations(name) VALUES ('${name.replaceAll("'", "''")}');\nCOMMIT;`);
    applied.push(name);
  }
  return applied;
}

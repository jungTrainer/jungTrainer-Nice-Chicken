import type { SaveView } from "@nice/shared";
import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";

export const MAX_SAVE_BYTES = 64 * 1024;
const KEEP_HISTORY = 5;

export async function readSave(db: Db, accountId: string): Promise<SaveView | null> {
  const r = (await db.query<{ revision: number; data: string; ms: string }>(
    "SELECT revision, data, (extract(epoch FROM updated_at) * 1000)::bigint::text AS ms FROM saves WHERE account_id = $1", [accountId]))[0];
  return r ? { revision: r.revision, data: r.data, updatedAt: Number(r.ms) } : null;
}
/** base는 앱이 마지막으로 본 번호(처음이면 0). 그 사이 다른 폰이 저장했으면 conflict와 함께 최신 저장을 돌려준다. */
export async function writeSave(db: Db, accountId: string, base: number, data: string): Promise<number> {
  if (Buffer.byteLength(data) > MAX_SAVE_BYTES) throw new ApiError("too_large");
  if (data.includes("\0")) throw new ApiError("bad_request"); // Postgres 글자 칸에 넣을 수 없는 값
  const revision = await db.tx(async (sql) => {
    const rows = base === 0
      ? await sql.query<{ revision: number }>("INSERT INTO saves(account_id, revision, data) VALUES ($1, 1, $2) ON CONFLICT (account_id) DO NOTHING RETURNING revision", [accountId, data])
      : await sql.query<{ revision: number }>("UPDATE saves SET revision = revision + 1, data = $3, updated_at = now() WHERE account_id = $1 AND revision = $2 RETURNING revision", [accountId, base, data]);
    const rev = rows[0]?.revision;
    if (!rev) return null;
    await sql.query("INSERT INTO save_history(account_id, revision, data) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [accountId, rev, data]);
    // 최근 5개와, 지난 7일은 날마다 마지막 1개씩 남긴다.
    await sql.query(`DELETE FROM save_history WHERE account_id = $1 AND revision <= $2 AND revision NOT IN (
      SELECT max(revision) FROM save_history WHERE account_id = $1 AND saved_at > now() - interval '7 days' GROUP BY (saved_at AT TIME ZONE 'Asia/Seoul')::date)`, [accountId, rev - KEEP_HISTORY]);
    await sql.query("UPDATE accounts SET last_seen = now() WHERE id = $1", [accountId]);
    return rev;
  });
  if (revision === null) throw new ApiError("conflict", { current: await readSave(db, accountId) });
  return revision;
}

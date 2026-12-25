import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Db, Sql } from "./db.ts";
import { ApiError } from "./errors.ts";

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
const TRANSFER_MS = 10 * 60_000;
// 헷갈리는 글자(0·O, 1·I·L)를 뺀 32진 문자
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

async function newSession(sql: Sql, accountId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await sql.query("INSERT INTO sessions(token_hash, account_id) VALUES ($1, $2)", [sha256(token), accountId]);
  return token;
}
/** 앱을 처음 열 때 만드는 익명 계정. 이름·전화번호 같은 개인정보를 받지 않는다. */
export const createAccount = (db: Db) => db.tx(async (sql) => {
  const accountId = randomUUID();
  await sql.query("INSERT INTO accounts(id) VALUES ($1)", [accountId]);
  await sql.query("INSERT INTO wallets(account_id) VALUES ($1)", [accountId]);
  return { accountId, token: await newSession(sql, accountId) };
});
export async function accountForToken(db: Db, token: string): Promise<string | null> {
  if (token.length < 20 || token.length > 100) return null;
  const rows = await db.query<{ account_id: string }>(
    `SELECT s.account_id FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = $1 AND a.deleted_at IS NULL`, [sha256(token)]);
  return rows[0]?.account_id ?? null;
}
/** 폰을 바꿀 때 옛 폰에서 만드는 10분짜리 번호 */
export async function createTransferCode(db: Db, accountId: string, now: number) {
  const code = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  await db.tx(async (sql) => {
    await sql.query("DELETE FROM transfer_codes WHERE account_id = $1", [accountId]);
    await sql.query("INSERT INTO transfer_codes(code_hash, account_id, expires_at) VALUES ($1, $2, to_timestamp($3 / 1000.0))", [sha256(code), accountId, now + TRANSFER_MS]);
  });
  return { code: `${code.slice(0, 5)}-${code.slice(5)}`, expiresAt: now + TRANSFER_MS };
}
/** 새 폰에서 번호를 넣으면 그 계정으로 이어지고, 옛 폰의 연결은 끊긴다. */
export const claimTransferCode = (db: Db, input: string, now: number) => db.tx(async (sql) => {
  const code = input.toUpperCase().replace(/[^0-9A-Z]/g, "");
  const rows = await sql.query<{ account_id: string }>(
    `UPDATE transfer_codes SET used_at = to_timestamp($2 / 1000.0)
      WHERE code_hash = $1 AND used_at IS NULL AND expires_at > to_timestamp($2 / 1000.0) RETURNING account_id`, [sha256(code), now]);
  const accountId = rows[0]?.account_id;
  if (!accountId) throw new ApiError("code_invalid");
  await sql.query("DELETE FROM sessions WHERE account_id = $1", [accountId]);
  return { accountId, token: await newSession(sql, accountId) };
});
/** 계정 삭제(스토어 필수 기능). 구매 기록은 계정과 끊어 영수증 재사용만 막는다. */
export const deleteAccount = (db: Db, accountId: string) => db.query("DELETE FROM accounts WHERE id = $1", [accountId]);

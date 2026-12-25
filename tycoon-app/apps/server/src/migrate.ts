import { dirname, join } from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { migrate, pgDb } from "./db.ts";

const here = dirname(fileURLToPath(import.meta.url));
const dir = [join(here, "migrations"), join(here, "../migrations")].find(existsSync)!;
const url = process.env["DATABASE_URL"];
if (!url) throw new Error("환경 변수 DATABASE_URL이 필요합니다.");
const db = pgDb(url, 1);
try { const done = await migrate(db, dir); console.log(done.length ? `적용: ${done.join(", ")}` : "새로 적용할 것이 없습니다."); } finally { await db.close(); }

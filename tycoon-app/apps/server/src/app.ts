import { randomUUID, timingSafeEqual } from "node:crypto";
import { ITEMS, PRODUCTS } from "@nice/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { accountForToken, claimTransferCode, createAccount, createTransferCode, deleteAccount, sha256 } from "./accounts.ts";
import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";
import type { RateLimiter } from "./limits.ts";
import type { PurchaseVerifier } from "./purchases.ts";
import { MAX_SAVE_BYTES, readSave, writeSave } from "./saves.ts";
import { buyItem, claimReward, fulfil, readWallet, refund, useItem } from "./wallet.ts";

export interface Deps {
  db: Db;
  limiter: RateLimiter;
  verifiers: Record<string, PurchaseVerifier>;
  origins: string[];
  /** 앞단 프록시가 넣어 주는 손님 IP 헤더 이름. 없으면 IP 제한은 모두 합쳐 센다. */
  ipHeader?: string | undefined;
  /** 우리가 믿는 프록시 수. 헤더의 오른쪽에서 이만큼 센 값만 믿는다(왼쪽은 손님이 꾸며 넣을 수 있다). */
  proxyHops?: number | undefined;
  /** 환불 알림을 넣는 내부 작업용 열쇠 */
  internalKey?: string | undefined;
  clock?: () => number;
  log?: (line: Record<string, unknown>) => void;
}
type Env = { Variables: { requestId: string; accountId: string } };
const KEY = /^[\w-]{8,64}$/;

export function createApp(deps: Deps) {
  const { db, limiter } = deps, clock = deps.clock ?? Date.now, log = deps.log ?? (() => {});
  const app = new Hono<Env>();

  app.use(async (c, next) => {
    const id = randomUUID(), t = performance.now();
    c.set("requestId", id);
    await next();
    c.header("x-request-id", id);
    c.header("cache-control", "no-store");
    log({ level: "info", id, method: c.req.method, path: c.req.path, status: c.res.status, ms: Math.round(performance.now() - t) });
  });
  app.use(cors({ origin: deps.origins, allowHeaders: ["authorization", "content-type"], allowMethods: ["GET", "POST", "PUT", "DELETE"], maxAge: 86400 }));
  app.use(bodyLimit({ maxSize: MAX_SAVE_BYTES * 2 + 1024, onError: () => { throw new ApiError("too_large"); } }));
  app.onError((e, c) => {
    const requestId = c.get("requestId");
    if (e instanceof ApiError) return c.json({ error: e.code, requestId, ...e.extra }, e.status);
    log({ level: "error", id: requestId, path: c.req.path, error: e.message, stack: e.stack });
    return c.json({ error: "internal", requestId }, 500);
  });
  app.notFound((c) => c.json({ error: "not_found", requestId: c.get("requestId") }, 404));

  const body = async (c: { req: { json(): Promise<unknown> } }): Promise<Record<string, unknown>> => {
    let v: unknown;
    try { v = await c.req.json(); } catch (e) { if (e instanceof ApiError) throw e; throw new ApiError("bad_request"); }
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new ApiError("bad_request");
    return v as Record<string, unknown>;
  };
  const text = (v: unknown, max: number): string => { if (typeof v !== "string" || !v || v.length > max) throw new ApiError("bad_request"); return v; };
  const key = (v: unknown): string => { if (typeof v !== "string" || !KEY.test(v)) throw new ApiError("bad_request"); return v; };
  const ip = (c: { req: { header(n: string): string | undefined } }) => sha256((deps.ipHeader && c.req.header(deps.ipHeader)?.split(",").at(-(deps.proxyHops ?? 1))?.trim()) || "all").slice(0, 24);
  // 틀린 열쇠를 쏟아붓는 IP는 그 1분 동안 DB까지 보내지 않는다.
  const blocked = new Map<string, number>();

  app.get("/health", (c) => c.json({ ok: true }));
  app.get("/ready", async (c) => { await db.query("SELECT 1"); return c.json({ ok: true }); });
  app.get("/v1/catalog", (c) => c.json({ items: ITEMS, products: PRODUCTS.filter((p) => !("hidden" in p)) }));

  app.post("/v1/accounts", async (c) => {
    await limiter.hit(`new:${ip(c)}`, deps.ipHeader ? 300 : 5000, 3_600_000, clock());
    return c.json(await createAccount(db), 201);
  });
  app.post("/v1/transfer/claim", async (c) => {
    await limiter.hit(`transfer:${ip(c)}`, deps.ipHeader ? 60 : 500, 600_000, clock());
    const b = await body(c);
    return c.json(await claimTransferCode(db, text(b["code"], 32), key(b["claimer"]), clock()));
  });

  // 스토어 환불 알림을 받는 작업(예: Google Pub/Sub 수신기)이 부른다. 앱에서는 부르지 않는다.
  app.post("/internal/refund", async (c) => {
    const given = Buffer.from(sha256(c.req.header("x-internal-key") ?? "")), want = Buffer.from(sha256(deps.internalKey ?? randomUUID()));
    if (!deps.internalKey || !timingSafeEqual(given, want)) throw new ApiError("not_found");
    const b = await body(c);
    return c.json({ refunded: await refund(db, text(b["platform"], 20), text(b["orderId"], 512)) });
  });

  const me = new Hono<Env>();
  me.use(async (c, next) => {
    const token = /^Bearer (\S+)$/.exec(c.req.header("authorization") ?? "")?.[1];
    const from = ip(c), now = clock();
    if ((blocked.get(from) ?? 0) > now) throw new ApiError("rate_limited", { retryAfterMs: blocked.get(from)! - now });
    const accountId = token ? await accountForToken(db, token) : null;
    if (!accountId) {
      if (deps.ipHeader) try { await limiter.hit(`bad:${from}`, 60, 60_000, now); } catch (e) {
        if (blocked.size > 10_000) blocked.clear();
        blocked.set(from, (Math.floor(now / 60_000) + 1) * 60_000);
        throw e;
      }
      throw new ApiError("unauthorized");
    }
    await limiter.hit(`acct:${accountId}`, 120, 60_000, clock());
    c.set("accountId", accountId);
    await next();
  });
  me.get("/save", async (c) => c.json({ save: await readSave(db, c.get("accountId")), now: clock() }));
  me.put("/save", async (c) => {
    const b = await body(c), base = b["base"];
    if (!Number.isSafeInteger(base) || (base as number) < 0 || (base as number) > 2_000_000_000) throw new ApiError("bad_request");
    if (typeof b["data"] !== "string" || !b["data"]) throw new ApiError("bad_request");
    return c.json({ revision: await writeSave(db, c.get("accountId"), base as number, b["data"]) });
  });
  me.get("/wallet", async (c) => c.json({ wallet: await readWallet(db, c.get("accountId")), now: clock() }));
  me.post("/rewards/claim", async (c) => c.json(await claimReward(db, c.get("accountId"), text((await body(c))["reward"], 64), clock())));
  me.post("/shop/buy", async (c) => { const b = await body(c); return c.json(await buyItem(db, c.get("accountId"), text(b["itemId"], 64), key(b["key"]))); });
  me.post("/inventory/use", async (c) => { const b = await body(c); return c.json(await useItem(db, c.get("accountId"), text(b["itemId"], 64), key(b["key"]))); });
  me.post("/purchases", async (c) => {
    const b = await body(c), verifier = Object.hasOwn(deps.verifiers, String(b["platform"])) ? deps.verifiers[String(b["platform"])] : undefined;
    if (!verifier) throw new ApiError("not_supported");
    const verified = await verifier.verify(text(b["productId"], 64), text(b["token"], 4096), c.get("accountId"));
    return c.json(await fulfil(db, c.get("accountId"), verified));
  });
  me.post("/transfer", async (c) => c.json(await createTransferCode(db, c.get("accountId"), clock())));
  me.delete("/account", async (c) => { await deleteAccount(db, c.get("accountId")); return c.json({ deleted: true }); });
  app.route("/v1/me", me);
  return app;
}

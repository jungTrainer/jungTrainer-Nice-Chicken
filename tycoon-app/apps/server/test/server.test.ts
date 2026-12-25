import { generateKeyPairSync, randomUUID } from "node:crypto";
import { kstDay } from "@nice/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.ts";
import { migrate, type Db } from "../src/db.ts";
import { googleVerifier } from "../src/purchases.ts";
import { MIGRATIONS, client, realPg, testDb } from "./helpers.ts";

let db: Db, now = Date.UTC(2026, 11, 26, 3), call: ReturnType<typeof client>;
beforeAll(async () => { db = await testDb(); call = client(db, { clock: () => now, internalKey: "internal-test-key" }); });
afterAll(() => db.close());
const join_ = async () => (await call("POST", "/v1/accounts")).json as { accountId: string; token: string };
const eggs = async (token: string) => { const b = (await call("GET", "/v1/me/wallet", { token })).json.wallet.balance; return b.paid + b.free; };
const buyEggs = (token: string, productId: string, receipt: string) => call("POST", "/v1/me/purchases", { token, body: { platform: "mock", productId, token: receipt } });
const ledgerSum = async (id: string) => (await db.query<{ p: number; f: number; d: number }>("SELECT coalesce(sum(paid_delta),0)::int p, coalesce(sum(free_delta),0)::int f, coalesce(sum(debt_delta),0)::int d FROM ledger WHERE account_id = $1", [id]))[0];
const walletRow = async (id: string) => (await db.query<{ p: number; f: number; d: number }>("SELECT paid p, free f, debt d FROM wallets WHERE account_id = $1", [id]))[0];

describe("기본", () => {
  it("상태 확인과 상품 목록을 준다. 매장 전용 상품은 목록에 나오지 않는다", async () => {
    expect((await call("GET", "/ready")).json).toEqual({ ok: true });
    const { json } = await call("GET", "/v1/catalog");
    expect(json.products.map((p: { id: string }) => p.id)).toEqual(["starter_pack", "eggs_80", "eggs_450", "eggs_1000"]);
  });
  it("모르는 주소·깨진 요청·없는 열쇠를 안전하게 거절한다", async () => {
    expect((await call("GET", "/nope")).status).toBe(404);
    expect((await call("GET", "/v1/me/wallet")).status).toBe(401);
    expect((await call("GET", "/v1/me/wallet", { token: "x".repeat(43) })).status).toBe(401);
    const { token } = await join_();
    for (const body of ["{", "[]", "null", { reward: 5 }, {}]) expect((await call("POST", "/v1/me/rewards/claim", { token, body })).status).toBe(400);
  });
  it("허용한 주소에서 온 화면에만 CORS를 열어 준다", async () => {
    expect((await call("GET", "/health", { headers: { origin: "https://app.example" } })).headers.get("access-control-allow-origin")).toBe("https://app.example");
    expect((await call("GET", "/health", { headers: { origin: "https://evil.example" } })).headers.get("access-control-allow-origin")).toBeNull();
  });
  it("마이그레이션은 다시 돌려도 한 번만 적용된다", async () => expect(await migrate(db, MIGRATIONS)).toEqual([]));
  it.runIf(realPg)("서버 여러 대가 동시에 마이그레이션해도 한 번만 적용된다", async () => {
    await db.exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
    const done = await Promise.all([1, 2, 3, 4].map(() => migrate(db, MIGRATIONS)));
    expect(done.flat()).toEqual(["0001_init.sql"]);
  });
  it("열쇠 원문을 DB에 남기지 않는다", async () => {
    const { token } = await join_();
    expect(await db.query("SELECT 1 FROM sessions WHERE token_hash = $1", [token])).toEqual([]);
  });
});

describe("저장", () => {
  it("번호가 맞을 때만 덮어쓰고, 어긋나면 최신 저장을 돌려준다", async () => {
    const { token } = await join_();
    const put = (base: unknown, data: unknown) => call("PUT", "/v1/me/save", { token, body: { base, data } });
    expect((await call("GET", "/v1/me/save", { token })).json.save).toBeNull();
    expect((await put(0, "a")).json.revision).toBe(1);
    expect((await put(1, "b")).json.revision).toBe(2);
    const stale = await put(1, "old-phone");
    expect(stale.status).toBe(409);
    expect(stale.json.current).toMatchObject({ revision: 2, data: "b" });
    expect((await put(0, "new-phone")).status).toBe(409);
    for (const [b, d] of [[2, "a\u0000b"], [-1, "x"], [1.5, "x"], ["2", "x"], [2, ""], [2, 5]]) expect((await put(b, d)).status).toBe(400);
    expect((await put(2, "가".repeat(30_000))).status).toBe(413);
    expect((await put(2, "x".repeat(300_000))).status).toBe(413);
  });
  it("최근 5개만 기록으로 남긴다", async () => {
    const { token, accountId } = await join_();
    for (let i = 0; i < 9; i++) await call("PUT", "/v1/me/save", { token, body: { base: i, data: `s${i}` } });
    expect((await db.query("SELECT revision FROM save_history WHERE account_id = $1 ORDER BY 1", [accountId])).map((r) => r["revision"])).toEqual([5, 6, 7, 8, 9]);
  });
  it("지난 7일은 날마다 마지막 저장을 하나씩 남긴다", async () => {
    const { token, accountId } = await join_();
    for (let i = 0; i < 6; i++) { await call("PUT", "/v1/me/save", { token, body: { base: i, data: `d${i}` } }); if (i < 3) await db.query("UPDATE save_history SET saved_at = now() - interval '2 days' WHERE account_id = $1", [accountId]); }
    for (let i = 6; i < 12; i++) await call("PUT", "/v1/me/save", { token, body: { base: i, data: `d${i}` } });
    expect((await db.query("SELECT revision FROM save_history WHERE account_id = $1 ORDER BY 1", [accountId])).map((r) => r["revision"])).toEqual([3, 8, 9, 10, 11, 12]);
  });
});

describe("황금알", () => {
  it("보상은 목록에 있는 것만, 오늘 것만, 한 번만 준다", async () => {
    const { token } = await join_(), claim = (reward: string) => call("POST", "/v1/me/rewards/claim", { token, body: { reward } });
    const today = kstDay(now);
    expect((await claim(`daily:${today}:taps`)).json.eggs).toBe(5);
    expect((await claim(`daily:${today}:taps`)).json.error).toBe("already_claimed");
    expect((await claim("daily:2026-01-01:taps")).json.error).toBe("unknown_reward");
    for (const r of [`daily:${today}:taps:x`, `daily:${today}:hack`, "once:toString", "once:ending:2", "eggs:999", "daily"]) expect((await claim(r)).json.error).toBe("unknown_reward");
    expect((await claim("once:ending")).json.wallet.balance).toEqual({ paid: 0, free: 55 });
    now += 86_400_000;
    expect((await claim(`daily:${kstDay(now)}:taps`)).status).toBe(200);
  });
  it("같은 구매 번호는 한 번만 빠지고, 무료 황금알부터 쓴다", async () => {
    const { token, accountId } = await join_();
    await buyEggs(token, "eggs_80", "ok:" + randomUUID());
    await call("POST", "/v1/me/rewards/claim", { token, body: { reward: "once:story_busan" } });
    const buy = (itemId: string, key: string) => call("POST", "/v1/me/shop/buy", { token, body: { itemId, key } });
    const a = await buy("golden_spatula", "key-aaaa-1"), b = await buy("golden_spatula", "key-aaaa-1");
    expect(a.json.wallet).toEqual({ balance: { paid: 70, free: 0 }, inventory: { golden_spatula: 1 }, bought: [] });
    expect(b.json.wallet).toEqual(a.json.wallet);
    expect((await buy("time_fridge", "key-aaaa-1")).status).toBe(400);
    expect((await buy("outfit_gyeseong", "key-aaaa-2")).json.error).toBe("not_for_sale");
    expect((await buy("constructor", "key-aaaa-3")).json.error).toBe("unknown_item");
    expect((await buy("outfit_hanbok", "key-aaaa-4")).json.error).toBe("not_enough_eggs");
    expect((await buy("group_flyer", "짧음")).status).toBe(400);
    expect(await ledgerSum(accountId)).toEqual(await walletRow(accountId));
  });
  it("꾸미기는 두 번 살 수 없다", async () => {
    const { token } = await join_();
    await buyEggs(token, "eggs_450", "ok:" + randomUUID());
    const buy = (key: string) => call("POST", "/v1/me/shop/buy", { token, body: { itemId: "outfit_hanbok", key } });
    expect((await buy("cos-00001")).status).toBe(200);
    expect((await buy("cos-00002")).json.error).toBe("already_owned");
    expect(await eggs(token)).toBe(350);
  });
  it("동시에 여러 번 눌러도 잔액이 마이너스가 되지 않는다", async () => {
    const { token, accountId } = await join_();
    await buyEggs(token, "eggs_80", "ok:" + randomUUID());
    const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => call("POST", "/v1/me/shop/buy", { token, body: { itemId: "golden_spatula", key: `race-${i}-xxxx` } })));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(4);
    expect(rs.filter((r) => r.json.error === "not_enough_eggs")).toHaveLength(8);
    expect(await walletRow(accountId)).toEqual({ p: 0, f: 0, d: 0 });
    const same = await Promise.all(Array.from({ length: 8 }, () => call("POST", "/v1/me/inventory/use", { token, body: { itemId: "golden_spatula", key: "same-key-1" } })));
    expect(same.every((r) => r.status === 200 && r.json.wallet.inventory.golden_spatula === 3)).toBe(true);
  });
  it("없는 아이템은 쓸 수 없고 꾸미기는 써 없어지지 않는다", async () => {
    const { token } = await join_(), use = (itemId: string) => call("POST", "/v1/me/inventory/use", { token, body: { itemId, key: randomUUID() } });
    expect((await use("secret_note")).json.error).toBe("not_in_inventory");
    expect((await use("outfit_hanbok")).json.error).toBe("unknown_item");
  });
});

describe("구매와 매장 선물", () => {
  it("영수증 하나는 한 계정에 한 번만 쓰인다", async () => {
    const a = await join_(), b = await join_(), order = "ok:" + randomUUID();
    expect((await buyEggs(a.token, "starter_pack", order)).json).toMatchObject({ granted: true, wallet: { balance: { paid: 100, free: 0 }, inventory: { golden_spatula: 2 }, bought: ["starter_pack"] } });
    expect((await buyEggs(a.token, "starter_pack", order)).json).toMatchObject({ granted: false, wallet: { balance: { paid: 100, free: 0 } } });
    expect((await buyEggs(b.token, "starter_pack", order)).json.error).toBe("purchase_used");
    expect((await buyEggs(b.token, "nope", "ok:" + randomUUID())).json.error).toBe("unknown_product");
    expect((await buyEggs(b.token, "eggs_80", "fake")).json.error).toBe("purchase_invalid");
    expect((await call("POST", "/v1/me/purchases", { token: b.token, body: { platform: "apple", productId: "eggs_80", token: "x" } })).status).toBe(501);
    expect((await call("POST", "/v1/me/purchases", { token: b.token, body: { platform: "__proto__", productId: "eggs_80", token: "x" } })).status).toBe(501);
  });
  it("동시에 같은 영수증을 보내도 한 번만 지급한다", async () => {
    const a = await join_(), b = await join_(), order = "ok:" + randomUUID();
    const rs = await Promise.all([a, b, a, b, a, b].map((x) => buyEggs(x.token, "eggs_80", order)));
    expect(rs.filter((r) => r.json.granted === true)).toHaveLength(1);
    expect((await eggs(a.token)) + (await eggs(b.token))).toBe(80);
  });
  it("매장 코드로 받은 황금알은 무료로 적힌다", async () => {
    const { token } = await join_();
    expect((await buyEggs(token, "gift_regular", "promo:" + randomUUID())).json.wallet).toEqual({ balance: { paid: 0, free: 50 }, inventory: { golden_spatula: 1 }, bought: [] });
    expect((await buyEggs(token, "gift_apron", "promo:" + randomUUID())).json.wallet.inventory.outfit_gyeseong).toBe(1);
  });
  it("환불하면 거둬들이고, 이미 쓴 만큼은 다음 황금알에서 뺀다", async () => {
    const { token, accountId } = await join_(), id = randomUUID();
    await buyEggs(token, "eggs_80", "ok:" + id);
    await call("POST", "/v1/me/shop/buy", { token, body: { itemId: "time_fridge", key: "refund-0001" } });
    const refund = (key: string) => call("POST", "/internal/refund", { headers: { "x-internal-key": key }, body: { platform: "mock", orderId: id } });
    expect((await refund("wrong")).status).toBe(404);
    expect((await refund("internal-test-key")).json.refunded).toBe(true);
    expect((await refund("internal-test-key")).json.refunded).toBe(false);
    expect(await walletRow(accountId)).toEqual({ p: 0, f: 0, d: 30 });
    await call("POST", "/v1/me/rewards/claim", { token, body: { reward: "once:ending" } });
    expect(await walletRow(accountId)).toEqual({ p: 0, f: 20, d: 0 });
    expect(await ledgerSum(accountId)).toEqual(await walletRow(accountId));
  });
});

describe("폰 바꾸기와 삭제", () => {
  it("번호로 옮기면 옛 폰은 끊기고 번호는 한 번, 10분만 쓸 수 있다", async () => {
    const old = await join_();
    await call("PUT", "/v1/me/save", { token: old.token, body: { base: 0, data: "mine" } });
    const { json: t } = await call("POST", "/v1/me/transfer", { token: old.token });
    expect(t.code).toMatch(/^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);
    const claim = (code: string, claimer: string) => call("POST", "/v1/transfer/claim", { body: { code, claimer } });
    const lost = (await claim(t.code, "new-phone-1")).json; // 이 답이 사라졌다고 치자
    expect((await claim(t.code, "other-phone")).json.error).toBe("code_invalid");
    expect((await call("GET", "/v1/me/save", { token: old.token })).status).toBe(200); // 새 폰이 받을 때까지 옛 폰은 살아 있다
    const next = (await claim(t.code.toLowerCase().replace("-", " "), "new-phone-1")).json;
    expect(next.accountId).toBe(old.accountId);
    expect((await call("GET", "/v1/me/save", { token: lost.token })).status).toBe(401);
    expect((await call("GET", "/v1/me/save", { token: next.token })).json.save.data).toBe("mine");
    expect((await call("GET", "/v1/me/save", { token: old.token })).status).toBe(401);
    expect((await claim(t.code, "new-phone-1")).json.error).toBe("code_invalid");
    const late = (await call("POST", "/v1/me/transfer", { token: next.token })).json.code;
    now += 600_001;
    expect((await claim(late, "new-phone-2")).json.error).toBe("code_invalid");
    expect((await call("GET", "/v1/me/save", { token: next.token })).status).toBe(200);
  });
  it("계정을 지우면 자료가 사라지고, 쓴 영수증은 다시 쓸 수 없다", async () => {
    const a = await join_(), order = "ok:" + randomUUID();
    await buyEggs(a.token, "eggs_80", order);
    expect((await call("DELETE", "/v1/me/account", { token: a.token })).json.deleted).toBe(true);
    expect((await call("GET", "/v1/me/wallet", { token: a.token })).status).toBe(401);
    expect(await db.query("SELECT 1 FROM ledger WHERE account_id = $1", [a.accountId])).toEqual([]);
    expect((await buyEggs((await join_()).token, "eggs_80", order)).json.error).toBe("purchase_used");
  });
});

describe("요청 제한", () => {
  it("한 계정이 1분에 120번을 넘기면 잠시 막고, 다음 분에 풀린다", async () => {
    now = Math.ceil(now / 60_000) * 60_000;
    const { token } = await join_();
    const codes: number[] = [];
    for (let i = 0; i < 121; i++) codes.push((await call("GET", "/v1/me/wallet", { token })).status);
    expect(codes.slice(0, 120).every((x) => x === 200)).toBe(true);
    expect(codes[120]).toBe(429);
    now += 60_000;
    expect((await call("GET", "/v1/me/wallet", { token })).status).toBe(200);
  });
  it("번호 찍어 맞히기를 막는다", async () => {
    const strict = client(db, { clock: () => now, ipHeader: "x-forwarded-for" });
    let last = 0;
    // 왼쪽 값은 손님이 꾸밀 수 있으므로 매번 바꿔도 소용없어야 한다
    for (let i = 0; i < 61; i++) last = (await strict("POST", "/v1/transfer/claim", { body: { code: "AAAAA-AAAAA", claimer: "guesser-1" }, headers: { "x-forwarded-for": `10.0.0.${i}, 203.0.113.9` } })).status;
    expect(last).toBe(429);
  });
  it("틀린 열쇠를 쏟아붓는 IP만 막고 다른 손님은 그대로 쓴다", async () => {
    now += 120_000;
    const strict = client(db, { clock: () => now, ipHeader: "x-forwarded-for" }), { token } = await join_();
    let last = 0;
    for (let i = 0; i < 62; i++) last = (await strict("GET", "/v1/me/wallet", { token: "y".repeat(43), headers: { "x-forwarded-for": "198.51.100.7" } })).status;
    expect(last).toBe(429);
    expect((await strict("GET", "/v1/me/wallet", { token, headers: { "x-forwarded-for": "198.51.100.8" } })).status).toBe(200);
  });
});

describe("구글플레이 확인", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  const make = (status: number, purchase: unknown, seen: string[] = []) => googleVerifier({ packageName: "kr.test.app", clientEmail: "a@b", privateKey }, async (url) => {
    seen.push(url);
    return url.startsWith("https://oauth2") ? Response.json({ access_token: "t", expires_in: 3600 }) : new Response(JSON.stringify(purchase), { status });
  });
  it("결제 완료만 통과하고 대기·취소·가짜·다른 계정은 거절한다", async () => {
    const seen: string[] = [], ok = make(200, { purchaseState: 0, orderId: "GPA.1", obfuscatedExternalAccountId: "me" }, seen);
    expect(await ok.verify("eggs_80", "tok/en", "me")).toEqual({ platform: "google", orderId: "GPA.1", productId: "eggs_80", promo: false });
    await ok.verify("eggs_80", "tok2", "me");
    expect(seen.filter((u) => u.startsWith("https://oauth2"))).toHaveLength(1);
    expect(seen[1]).toContain("/applications/kr.test.app/purchases/products/eggs_80/tokens/tok%2Fen");
    await expect(ok.verify("eggs_80", "t", "someone")).rejects.toMatchObject({ code: "purchase_used" });
    await expect(make(200, { purchaseState: 2 }).verify("eggs_80", "t", "me")).rejects.toMatchObject({ code: "purchase_pending" });
    await expect(make(200, { purchaseState: 1 }).verify("eggs_80", "t", "me")).rejects.toMatchObject({ code: "purchase_invalid" });
    await expect(make(404, {}).verify("eggs_80", "t", "me")).rejects.toMatchObject({ code: "purchase_invalid" });
    await expect(make(500, {}).verify("eggs_80", "t", "me")).rejects.toMatchObject({ code: "store_unavailable" });
  });
  it("프로모션 코드는 주문 번호가 없어도 받는다", async () => {
    expect(await make(200, { purchaseState: 0, purchaseType: 1 }).verify("gift_regular", "abc", "me")).toMatchObject({ orderId: "token:abc", promo: true });
  });
});

describe("설정", () => {
  it("운영에서는 가짜 결제를 켤 수 없다", () => {
    expect(() => loadConfig({ NODE_ENV: "production", DATABASE_URL: "x", ALLOW_MOCK_PURCHASES: "1" })).toThrow();
    expect(Object.keys(loadConfig({ DATABASE_URL: "x" }).verifiers)).toEqual([]);
    expect(() => loadConfig({})).toThrow();
  });
});

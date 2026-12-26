// 앱의 연결 코드를 진짜 서버 코드(메모리 Postgres)와 붙여서 확인한다.
import { ITEMS } from "@nice/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../server/src/app.ts";
import type { Db } from "../../server/src/db.ts";
import { dbLimiter } from "../../server/src/limits.ts";
import { mockVerifier } from "../../server/src/purchases.ts";
import { testDb } from "../../server/test/helpers.ts";
import { josa } from "../src/ui/game.ts";
import { GUESTS, RIVALS } from "../src/core/content-fun.ts";
import { INGREDIENTS, ROADS, SAUCES } from "../src/core/content-play.ts";
import { hasSprite } from "../src/render/sprites.ts";
import { MENUS, REGIONS, STAFF } from "../src/core/content.ts";
import { Api } from "../src/platform/api.ts";
import { CloudSave } from "../src/platform/cloud.ts";
import { saveSlots, type StoragePort } from "../src/platform/storage.ts";
import { LocalWallet, RemoteWallet, UseQueue, totalEggs } from "../src/platform/wallet.ts";

const memory = (init: Record<string, string> = {}): StoragePort & { map: Map<string, string> } => { const map = new Map(Object.entries(init)); return { map, get: (k) => map.get(k) ?? null, set: (k, v) => { map.set(k, v); return true; }, remove: (k) => void map.delete(k) }; };
let db: Db, app: ReturnType<typeof createApp>;
beforeAll(async () => { db = await testDb(); app = createApp({ db, limiter: dbLimiter(db), verifiers: { mock: mockVerifier }, origins: [] }); });
afterAll(() => db.close());
/** 폰 한 대. net으로 연결을 끊거나, 서버는 처리했지만 응답만 잃어버리는 상황을 만든다. */
function phone() {
  const st = memory(), net = { mode: "ok" as "ok" | "down" | "lost" }, api = new Api("http://s", st, async (u, i) => {
    if (net.mode === "down") throw new TypeError("offline");
    const r = await app.request(u.replace("http://s", ""), i);
    if (net.mode === "lost") throw new TypeError("response lost");
    return r;
  });
  return { st, net, api, wallet: new RemoteWallet(api, st), cloud: new CloudSave(api, st) };
}

describe("기기 저장", () => {
  it("두 칸에 번갈아 저장하고 새것부터 읽는다", () => {
    const st = memory(), s = saveSlots(st);
    s.save("1"); s.save("2"); s.save("3");
    expect(saveSlots(st).load()).toEqual(["3", "2"]);
    const again = saveSlots(st); again.save("4");
    expect(again.load()).toEqual(["4", "3"]);
  });
  it("쓰다가 끊겨 한 칸이 깨지면 바로 앞 저장을 쓴다", () => {
    const st = memory(), s = saveSlots(st);
    s.save("old"); s.save("new");
    st.map.set("save.b", st.map.get("save.b")!.slice(0, -1));
    expect(saveSlots(st).load()).toEqual(["old"]);
  });
});

describe("체험판 지갑", () => {
  it("서버와 같은 규칙으로 돌고 껐다 켜도 남는다", async () => {
    const st = memory(), w = new LocalWallet(st, () => Date.UTC(2026, 0, 1));
    expect(await w.claim("once:ending")).toEqual({ ok: true, eggs: 50 });
    expect(await w.claim("once:ending")).toEqual({ ok: false, error: "already_claimed" });
    expect(await w.buy("outfit_hanbok", "k1")).toEqual({ ok: false, error: "not_enough_eggs" });
    await w.buy("golden_spatula", "k2"); await w.buy("golden_spatula", "k2");
    const again = new LocalWallet(st);
    expect(again.view).toEqual({ balance: { paid: 0, free: 30 }, inventory: { golden_spatula: 1 } });
    expect(await again.buy("outfit_gyeseong", "k3")).toEqual({ ok: false, error: "not_for_sale" });
  });
  it("망가진 기록이 있어도 새로 시작한다", () => { for (const bad of ["{", "null", '{"view":1}', "[]"]) expect(() => new LocalWallet(memory({ wallet: bad }))).not.toThrow(); });
});

describe("서버 지갑", () => {
  it("계정은 동시에 불러도 하나만 만든다", async () => {
    const p = phone(), before = (await db.query("SELECT 1 FROM accounts")).length;
    await Promise.all([p.wallet.refresh(), p.wallet.claim("once:ending"), p.cloud.check()]);
    expect((await db.query("SELECT 1 FROM accounts")).length).toBe(before + 1);
    expect(totalEggs(p.wallet.view)).toBe(50);
  });
  it("연결이 없으면 offline을 돌려주고 마지막 잔액을 그대로 보여 준다", async () => {
    const p = phone(); await p.wallet.claim("once:ending");
    p.net.mode = "down";
    expect(await p.wallet.buy("golden_spatula", "off-key-1")).toEqual({ ok: false, error: "offline" });
    expect(totalEggs(new RemoteWallet(p.api, p.st).view)).toBe(50);
  });
  it("쓰기 응답을 잃어버려도 다시 켜면 효과가 정확히 한 번 적용된다", async () => {
    const p = phone(); await p.wallet.claim("once:ending"); await p.wallet.buy("golden_spatula", "lost-key-1");
    const applied: string[] = [];
    p.net.mode = "lost";
    const q = new UseQueue(p.st, p.wallet, (id, key) => applied.push(id + key));
    expect((await q.use("golden_spatula")).ok).toBe(false);
    expect(applied).toEqual([]); expect(q.pending).not.toBeNull();
    p.net.mode = "ok";
    const reopened = new UseQueue(p.st, p.wallet, (id, key) => applied.push(id + key));
    expect((await reopened.resume()).ok).toBe(true);
    expect(applied).toHaveLength(1); expect(reopened.pending).toBeNull();
    expect(p.wallet.view.inventory.golden_spatula ?? 0).toBe(0);
    await reopened.resume(); expect(applied).toHaveLength(1);
  });
  it("답을 못 받고 다시 누르거나 두 번 눌러도 하나만 쓴다", async () => {
    const p = phone(); await p.wallet.claim("once:ending"); await p.wallet.buy("golden_spatula", "twice-key-1"); await p.wallet.buy("golden_spatula", "twice-key-2");
    const applied: string[] = [], q = new UseQueue(p.st, p.wallet, (_id, key) => applied.push(key));
    p.net.mode = "lost"; await q.use("golden_spatula"); p.net.mode = "ok";
    expect((await q.use("golden_spatula")).ok).toBe(true);
    expect(p.wallet.view.inventory.golden_spatula).toBe(1);
    await Promise.all([q.use("golden_spatula"), q.use("golden_spatula")]);
    expect(applied).toHaveLength(2); expect(p.wallet.view.inventory.golden_spatula ?? 0).toBe(0);
  });
  it("서버가 바빠 거절해도 끝나지 않은 쓰기를 덮어쓰지 않는다", async () => {
    const st = memory(), answers: ("offline" | "rate_limited" | "ok")[] = ["offline", "rate_limited", "ok"], applied: string[] = [];
    const stub = { view: { balance: { paid: 0, free: 0 }, inventory: {} }, use: async () => { const a = answers.shift()!; return a === "ok" ? { ok: true as const } : { ok: false as const, error: a }; } } as unknown as RemoteWallet;
    const q = new UseQueue(st, stub, (_i, key) => applied.push(key));
    await q.use("time_fridge"); const first = q.pending!.key;
    await q.use("secret_note"); expect(q.pending!.key).toBe(first);
    await q.resume(); expect(applied).toEqual([first]);
  });
  it("쓸 수 없다고 답하면 대기열을 비워 다음 쓰기를 막지 않는다", async () => {
    const p = phone(), q = new UseQueue(p.st, p.wallet, () => { throw new Error("적용되면 안 됨"); });
    expect(await q.use("secret_note")).toEqual({ ok: false, error: "not_in_inventory" });
    expect(q.pending).toBeNull();
  });
});

describe("서버 저장", () => {
  it("두 폰의 저장이 갈라지면 덮어쓰지 않고 알려 준다", async () => {
    const a = phone();
    expect(await a.cloud.push("A1")).toBe("saved");
    const code = (await a.api.call<{ code: string }>("POST", "/v1/me/transfer"));
    const b = phone(); if (!code.ok) throw new Error();
    expect((await b.api.claimTransfer(code.body.code)).ok).toBe(true);
    expect((await b.cloud.check())?.data).toBe("A1");
    expect(await b.cloud.push("B-덮어쓰기")).toBe("conflict");
    b.cloud.resolve();
    expect(await b.cloud.push("B2")).toBe("saved");
    // 옛 폰은 연결이 끊겨 새 폰의 저장을 건드릴 수 없다
    let lost = 0; a.api.onLost = () => lost++;
    expect(await a.cloud.push("A2")).toBe("offline");
    expect(lost).toBe(1);
    expect((await b.api.call<{ save: { data: string } }>("GET", "/v1/me/save"))).toMatchObject({ body: { save: { data: "B2" } } });
  });
  it("보내는 도중 앱이 꺼져도 한 폰이면 묻지 않는다", async () => {
    const p = phone(); await p.cloud.push("1");
    p.net.mode = "lost"; void p.cloud.push("2"); await new Promise((r) => setTimeout(r, 300)); p.net.mode = "ok";
    expect(await new CloudSave(p.api, p.st).check()).toBeNull();
  });
  it("번호를 옮기는 답을 잃어도 같은 번호를 다시 넣으면 이어진다", async () => {
    const a = phone(); await a.wallet.claim("once:ending");
    const code = await a.api.call<{ code: string }>("POST", "/v1/me/transfer"); if (!code.ok) throw new Error();
    const b = phone(); b.net.mode = "lost";
    expect((await b.api.claimTransfer(code.body.code)).ok).toBe(false);
    expect(await a.wallet.refresh()).toBe(true);
    b.net.mode = "ok";
    expect((await b.api.claimTransfer(code.body.code)).ok).toBe(true);
    await b.wallet.refresh(); expect(totalEggs(b.wallet.view)).toBe(50);
    expect(await a.wallet.refresh()).toBe(false);
  });
  it("저장 응답만 잃었을 때는 묻지 않고 이어서 저장한다", async () => {
    const p = phone(); await p.cloud.push("1");
    p.net.mode = "lost"; expect(await p.cloud.push("2")).toBe("offline");
    p.net.mode = "ok";
    expect(await new CloudSave(p.api, p.st).check()).toBeNull();
    p.net.mode = "lost"; await p.cloud.push("3"); p.net.mode = "ok";
    p.net.mode = "down"; await p.cloud.push("3-안 닿음"); p.net.mode = "ok";
    expect(await p.cloud.push("4")).toBe("saved");
    expect((await p.api.call("GET", "/v1/me/save"))).toMatchObject({ body: { save: { data: "4" } } });
  });
});

describe("그림과 말", () => {
  it("모든 메뉴·가족·지점·아이템에 그림이 있다", () => {
    const need = [...MENUS.map((m) => `m_${m.id}`), ...STAFF.map((s) => `s_${s.id}`), ...REGIONS.map((r) => `r_${r.id}`), ...GUESTS.map((g) => `g_${g.id}`), ...RIVALS.map((r) => `v_${r.id}`), ...INGREDIENTS.map((x) => `n_${x.id}`), ...SAUCES.map((x) => `u_${x.id}`), ...ROADS.flatMap((x, i) => [...x.things.map((k) => `o_${k}`), `side_${i * 2}`, `side_${i * 2 + 1}`, `home_${i}`]), "hen_0", "hen_1", "gold", "trophy", "scroll", "swords", "fist", "smile",
      ...ITEMS.flatMap((i) => (i.kind === "outfit" ? ["idle", "blink", "up", "happy"].map((p) => `rooster_${i.id.replace("outfit_", "")}_${p}`) : [`i_${i.id}`]))];
    expect(need.filter((n) => !hasSprite(n))).toEqual([]);
  });
  it("받침에 맞춰 을/를을 붙인다", () => { expect("후라이드" + josa("후라이드")).toBe("후라이드를"); expect("양념치킨" + josa("양념치킨")).toBe("양념치킨을"); });
});

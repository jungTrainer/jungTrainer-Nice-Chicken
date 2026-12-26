// 진짜 브라우저로 앱을 조작한다.  npm run e2e
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { extname, join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { serve } from "@hono/node-server";
import { chromium, type Browser, type Page } from "playwright";
import { createApp } from "../apps/server/src/app.ts";
import type { Db } from "../apps/server/src/db.ts";
import { dbLimiter } from "../apps/server/src/limits.ts";
import { mockVerifier } from "../apps/server/src/purchases.ts";
import { testDb } from "../apps/server/test/helpers.ts";

const root = resolve(import.meta.dirname, ".."), API = 18787;
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
let browser: Browser, db: Db, api: { close(cb?: () => void): unknown }, demo: http.Server, live: http.Server, demoUrl: string, liveUrl: string, down = false;
const files = (dir: string) => http.createServer((q, r) => void readFile(join(dir, q.url === "/" ? "index.html" : q.url!.split("?")[0]!)).then((d) => r.writeHead(200, { "content-type": TYPES[extname(q.url!)] ?? "text/html" }).end(d), () => r.writeHead(404).end()));
const listen = (s: http.Server) => new Promise<string>((ok) => s.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${(s.address() as { port: number }).port}`)));
before(async () => {
  const vite = (out: string, env: Record<string, string>) => execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "apps/client", "--mode", "test", "-c", "apps/client/vite.config.ts", "--outDir", out, "--logLevel", "error"], { cwd: root, env: { ...process.env, ...env }, stdio: "inherit" });
  vite("dist/test", {}); vite("dist/test-live", { VITE_API_URL: `http://127.0.0.1:${API}` });
  demo = files(join(root, "apps/client/dist/test")); live = files(join(root, "apps/client/dist/test-live"));
  demoUrl = await listen(demo); liveUrl = await listen(live);
  db = await testDb();
  const app = createApp({ db, limiter: dbLimiter(db), verifiers: { mock: mockVerifier }, origins: [liveUrl] });
  api = serve({ port: API, hostname: "127.0.0.1", fetch: (r) => (down ? new Response("down", { status: 502 }) : app.fetch(r)) });
  const executablePath = process.env["PLAYWRIGHT_CHROMIUM_EXECUTABLE"];
  browser = await chromium.launch({ args: ["--no-sandbox"], ...(executablePath ? { executablePath } : {}) });
});
after(async () => { await browser?.close(); demo?.close(); live?.close(); api?.close(); await db?.close(); });

/* eslint-disable @typescript-eslint/no-explicit-any */
const game = <T>(p: Page, f: (g: any) => T): Promise<T> => p.evaluate(`(${f.toString()})(window.game)`) as Promise<T>;
async function open(url: string, opts: { width?: number; height?: number; init?: () => void } = {}) {
  const ctx = await browser.newContext({ viewport: { width: opts.width ?? 390, height: opts.height ?? 844 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), errors: string[] = [];
  if (opts.init) await ctx.addInitScript(opts.init);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url); await p.waitForSelector("canvas"); await p.waitForFunction("window.game");
  return { ctx, p, errors };
}
const closeAll = async (p: Page) => { for (let i = 0; i < 6 && (await p.$(".dim")); i++) { if (await p.$(".dim button.card")) await p.click(".dim button.card"); await p.click(".dim .actions .btn:last-child"); } };
/** 튀김기를 원하는 만큼 익혀 둔다. */
const cook = (p: Page, ...ps: number[]) => p.evaluate((ps) => { const s = (window as any).game.s; s.actAt = Date.now(); s.simmerUntil = 0; s.tapBudget = 20; ps.forEach((q, i) => { s.vats[i].wait = 0; s.vats[i].p = q; }); }, ps);
/** 손가락을 튀김기에서 위로 민다. */
async function swipe(p: Page, k = 0, dy = -40) {
  const c = await p.context().newCDPSession(p), b = (await p.locator(".vat").nth(k).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height * 0.6, send = (type: string, touchPoints: object[]) => c.send("Input.dispatchTouchEvent", { type, touchPoints } as never);
  await send("touchStart", [{ x, y }]); await send("touchMove", [{ x: x + 3, y: y + dy }]); await send("touchEnd", []); await c.detach();
}
const crisp = async (p: Page, times: number) => { for (let i = 0; i < times; i++) { await cook(p, 1); await swipe(p); } };
const money = (p: Page) => game(p, (g) => String(g.s.money)).then(BigInt);

test("처음 켜면 이야기 → 기다렸다 위로 밀면 돈이 오르고, 새로고침해도 남는다", async () => {
  const { ctx, p, errors } = await open(demoUrl);
  assert.equal(await p.textContent(".dialog h2"), "나이스치킨 타이쿤");
  await p.waitForTimeout(600); assert.equal(await game(p, (g) => g.s.vats[0].p), 0, "이야기를 읽는 동안에는 익지 않는다");
  await closeAll(p); assert.equal(await p.locator(".vat:visible").count(), 1, "처음에는 한 칸만 쓴다");
  await swipe(p); assert.equal(await money(p), 0n, "덜 익은 것은 건지지 않는다");
  await p.waitForFunction("window.game.s.vats[0].p >= 1", null, { timeout: 8000 }); // 손대지 않고 정말로 익기를 기다린다
  assert.match((await p.locator(".vat").first().getAttribute("aria-label"))!, /지금 건져요/);
  await swipe(p); assert.equal(await money(p), 15_000n, "바삭하게 건진 다섯 조각");
  await crisp(p, 2); assert.equal(await p.locator(".vat:visible").count(), 2, "두 번 건지면 둘째 튀김기가 열린다");
  assert.equal(await money(p), 72_000n, "세 번 값 4만5천원과 첫 손님 팁 2만7천원");
  await p.reload(); await p.waitForFunction("window.game");
  assert.equal(await money(p), 72_000n);
  assert.equal(!!(await p.$(".dim")), false, "다시 켰을 때 첫 이야기가 또 나오지 않는다");
  assert.deepEqual(errors, []); await ctx.close();
});

test("짧게 누르거나 아래로 밀면 건지지 않고 불만 세진다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p); await game(p, (g) => { g.s.taps = 9; });
  await p.waitForTimeout(60); await cook(p, 1, 0.1, 0.1); await p.locator(".vat").first().tap(); assert.equal(await game(p, (g) => g.s.taps), 9); await p.locator(".vat").nth(1).tap(); assert.ok(await game(p, (g) => g.s.heat > 0)); await swipe(p, 0, 30);
  assert.equal(await game(p, (g) => g.s.taps), 9);
  await p.touchscreen.tap(180, 330); assert.equal(await money(p), 0n);
  await ctx.close();
});

test("설정에서 켜면 눌러서도 건질 수 있고 기억한다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  await p.click('[aria-label="설정"]'); await p.locator(".line", { hasText: "눌러서 건지기" }).locator(".btn").tap(); await closeAll(p);
  await p.reload(); await p.waitForFunction("window.game"); await closeAll(p); await cook(p, 1); await p.locator(".vat").first().tap();
  assert.equal(await money(p), 15_000n); await ctx.close();
});

test("두 손가락으로 두 튀김기를 함께 건지고, 창이 떠 있을 때는 뒤가 눌리지 않는다", async () => {
  const { ctx, p } = await open(demoUrl), cdp = await ctx.newCDPSession(p);
  await p.touchscreen.tap(180, 60); // 창 바깥을 눌러도 첫 이야기는 닫히지 않는다
  assert.ok(await p.$(".dim")); assert.equal(await game(p, (g) => g.s.heat), 0);
  await closeAll(p); await game(p, (g) => { g.s.taps = 9; g.refresh(); }); await cook(p, 1, 1, 0.1);
  const at = await Promise.all([0, 1].map(async (i) => { const b = (await p.locator(".vat").nth(i).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, id: i }; }));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at.map((q) => ({ ...q, y: q.y - 40 })) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.equal(await game(p, (g) => g.s.taps), 11);
  await ctx.close();
});

test("양념: 단서를 보고 끌어다 저어 찾고, 발라 두면 새로고침해도 남는다", async () => {
  const { ctx, p, errors } = await open(demoUrl); await closeAll(p);
  await p.click("nav button:has-text('연구')"); assert.equal(await p.locator(".row", { hasText: "양념 만들기" }).locator("button").count(), 0, "양념치킨을 팔기 전에는 잠겨 있다");
  await game(p, (g) => { g.s.taps = 9; g.s.money = 10n ** 6n; g.go("menu"); g.refresh(); }); await p.locator(".row", { hasText: "양념치킨" }).locator(".buy").tap(); assert.equal(await game(p, (g) => g.s.pantry.garlic), 3);
  await p.click("nav button:has-text('연구')"); await p.locator(".row", { hasText: "양념 만들기" }).locator(".buy").tap(); assert.match((await p.textContent(".clue"))!, /단서 1\/4/);
  const pot = (await p.locator(".pot").boundingBox())!, cx = pot.x + pot.width / 2, cy = pot.y + pot.height / 2, garlic = (await p.locator(".ing", { hasText: "마늘" }).boundingBox())!;
  const c = await ctx.newCDPSession(p), touch = (type: string, touchPoints: object[]) => c.send("Input.dispatchTouchEvent", { type, touchPoints } as never);
  const drag = async (b: { x: number; y: number; width: number; height: number }) => { const x = b.x + b.width / 2, y = b.y + b.height / 2; await touch("touchStart", [{ x, y }]); for (let i = 1; i <= 8; i++) { await touch("touchMove", [{ x: x + ((cx - x) * i) / 8, y: y + ((cy - y) * i) / 8 }]); await p.waitForTimeout(16); } await touch("touchEnd", []); };
  await drag(garlic); assert.equal(await p.locator(".slot").count(), 1, "손가락으로 끌어다 놓으면 들어간다");
  await p.locator(".ing", { hasText: "간장" }).tap(); assert.equal(await p.locator(".slot").count(), 2, "눌러도 들어간다");
  await p.click(".dim .btn.main"); await p.waitForSelector(".mix-say.near"); assert.equal(await p.locator(".slot").count(), 0); assert.equal(await game(p, (g) => g.s.pantry.garlic), 2);
  await p.locator(".ing", { hasText: "마늘" }).tap(); await drag((await p.locator(".ing", { hasText: "꿀" }).boundingBox())!); assert.equal(await p.locator(".slot").count(), 2);
  const right = cx + Math.min(60, pot.width / 2 - 6); await p.mouse.move(right, cy); await p.mouse.down(); for (let i = 1; i < 60 && !(await p.$(".pot.spin")); i++) await p.mouse.move(cx + Math.cos(i / 2) * (right - cx), cy + Math.sin(i / 2) * 20); await p.mouse.up();
  await p.waitForSelector(".mix-say.good:has-text('찾았다!')"); assert.deepEqual(await game(p, (g) => g.s.sauces), ["garlic_honey"]);
  await p.click("text=이 양념 바르기"); await closeAll(p); await p.reload(); await p.waitForFunction("window.game"); assert.equal(await game(p, (g) => g.s.sauce), "garlic_honey");
  await p.click("nav button:has-text('연구')"); await p.locator(".row", { hasText: "양념책" }).locator(".buy").tap(); assert.equal(await p.locator(".sauce").count(), 4); assert.equal(await p.locator(".sauce.hid").count(), 3); await p.click("text=바른 중"); assert.equal(await game(p, (g) => g.s.sauce), "");
  assert.deepEqual(errors, []); await ctx.close();
});

test("배달: 밀어서 피하고, 하는 동안 튀김기는 멈추고, 끝나면 돈과 횟수가 한 번만 바뀐다", async () => {
  const { ctx, p, errors } = await open(demoUrl), cdp = await ctx.newCDPSession(p); await closeAll(p);
  await game(p, (g) => { g.s.menus.yang = 1; g.s.staff.neighbor = 1; g.s.taps = 9; g.s.groupAt = 0; g.refresh(true); g.s.groupAt = 1e12; });
  await p.click(".skill.go"); assert.match((await p.textContent(".dialog"))!, /3번/); await p.click(".dim .btn.main"); await p.waitForSelector(".ride"); await p.waitForTimeout(1200);
  await cook(p, 0.9); const lane = () => game(p, (g) => g.riding.ride.lane), before = await money(p);
  const push = async (dx: number) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 190, y: 500 }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 190 + dx, y: 503 }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
  assert.equal(await lane(), 1); await push(50); assert.equal(await lane(), 2); await push(-50); assert.equal(await lane(), 1); await p.keyboard.press("ArrowLeft"); assert.equal(await lane(), 0); await p.touchscreen.tap(350, 600); assert.equal(await lane(), 1);
  assert.equal(await game(p, (g) => g.s.vats[0].p), 0.9, "달리는 동안 튀김기는 멈추고 가족만 번다");
  await game(p, (g) => { g.riding.ride.t = 29_900; g.riding.ride.coins = 12; g.riding.ride.things = []; }); await p.waitForSelector(".ride", { state: "detached" }); assert.match((await p.textContent(".dialog"))!, /12/);
  const after = await money(p); assert.ok(after > before); await p.waitForTimeout(400); assert.ok((await money(p)) - after < after / 5n); await p.click("text=가게로");
  assert.equal(await game(p, (g) => g.s.ride.used), 1); await p.reload(); await p.waitForFunction("window.game"); assert.equal(await game(p, (g) => g.s.ride.used), 1);
  assert.deepEqual(errors, []); await ctx.close();
});

test("재료가 많은 작은 화면에서도 그릇이 보이는 채로 손가락으로 끌어 넣고, 옆으로 넘길 수 있다", async () => {
  for (const [width, height] of [[320, 568], [390, 664]] as const) {
    const { ctx, p } = await open(demoUrl, { width, height }); await closeAll(p); const c = await ctx.newCDPSession(p), touch = (type: string, touchPoints: object[]) => c.send("Input.dispatchTouchEvent", { type, touchPoints } as never);
    await game(p, (g) => { g.s.taps = 9; g.s.regions = 6; g.s.menus.yang = 1; for (const k in g.s.pantry) g.s.pantry[k] = 9; g.go("research"); }); await p.locator(".row", { hasText: "양념 만들기" }).locator(".buy").tap();
    const slide = async (x: number, y: number, tx: number, ty: number) => { await touch("touchStart", [{ x, y }]); for (let i = 1; i <= 8; i++) { await touch("touchMove", [{ x: x + ((tx - x) * i) / 8, y: y + ((ty - y) * i) / 8 }]); await p.waitForTimeout(16); } await touch("touchEnd", []); await p.waitForTimeout(500); };
    const list = (await p.locator(".ings").boundingBox())!; await slide(list.x + list.width - 20, list.y + 30, list.x + 10, list.y + 30); assert.ok(await p.evaluate(() => document.querySelector(".ings")!.scrollLeft > 40), "옆으로 넘어간다"); assert.equal(await p.locator(".slot").count(), 0);
    const pot = (await p.locator(".pot").boundingBox())!, body = (await p.locator(".dialog-body").boundingBox())!; assert.ok(pot.y >= body.y && list.y + list.height <= body.y + body.height + 2, `${width}x${height}: 그릇과 재료가 함께 보인다`);
    for (let n = 0; n < 2; n++) { const b = await p.evaluate(() => { const l = document.querySelector(".ings")!.getBoundingClientRect(), e = [...document.querySelectorAll(".ing:not(.in)")].map((q) => q.getBoundingClientRect()).find((q) => q.left > l.left && q.right < l.right)!; return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; }); await slide(b.x, b.y, pot.x + pot.width / 2, pot.y + pot.height / 2); assert.equal(await p.locator(".slot").count(), n + 1); }
    await ctx.close();
  }
});

test("배달하는 동안 이야기 창은 기다리고, 창이 떠 있으면 달리기도 멈춘다", async () => {
  const { ctx, p, errors } = await open(demoUrl); await closeAll(p); await game(p, (g) => { g.s.taps = 9; g.s.menus.yang = 1; g.s.staff.neighbor = 1; g.s.groupAt = 1e12; g.refresh(true); g.rideOut(); g.rideOut(); }); await p.waitForSelector(".ride");
  assert.equal(await p.locator(".ride").count(), 1, "두 번 눌러도 하나만"); assert.equal(await game(p, (g) => g.s.ride.used), 1); await p.waitForTimeout(1200);
  await game(p, (g) => { g.s.regionEarned = 10n ** 12n; }); await p.waitForTimeout(400); assert.equal(await p.locator(".dim").count(), 0, "이야기는 배달이 끝나고 나온다"); assert.equal(await game(p, (g) => g.s.stories), 1);
  await game(p, (g) => g.showMissions()); await p.waitForTimeout(60); const t = await game(p, (g) => g.riding.ride.t); await p.waitForTimeout(500); assert.equal(await game(p, (g) => g.riding.ride.t), t, "창을 읽는 동안 멈춘다"); await closeAll(p);
  await p.waitForTimeout(300); assert.equal(await game(p, (g) => g.riding.ride.t), t, "다시 세고 출발한다"); await p.waitForTimeout(2200); const u = await game(p, (g) => { g.pause(); g.resume(); return g.riding.ride.t; }); await p.waitForTimeout(400); assert.equal(await game(p, (g) => g.riding.ride.t), u, "잠깐 내렸다 와도 다시 센다"); await p.waitForTimeout(2200); assert.ok((await game(p, (g) => g.riding.ride.t)) > t);
  await p.click(".ride .btn"); assert.equal(await p.textContent(".dialog h2"), "중간에 돌아왔어요"); await p.click("text=가게로"); assert.equal(await p.textContent(".dialog h2"), "골목에서 시작한 한 끼");
  assert.deepEqual(errors, []); await ctx.close();
});

test("물려준 뒤에도 찾은 양념은 양념책에서 바르고 벗길 수 있다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p); await game(p, (g) => { g.s.taps = 9; g.s.legacy = 1; g.s.menus.yang = 1; g.s.sauces = ["garlic_honey", "mars"]; g.s.sauce = "mars"; g.go("research"); });
  await p.locator(".row", { hasText: "양념책" }).locator(".buy").tap(); await p.locator(".sauce", { hasText: "화성의 맛" }).locator(".buy").tap(); assert.equal(await game(p, (g) => g.s.sauce), ""); await p.locator(".sauce", { hasText: "화성의 맛" }).locator(".buy").tap(); assert.equal(await game(p, (g) => g.s.sauce), "mars");
  await ctx.close();
});

test("배달 중에 앱을 내렸다 와도 그대로 이어지고, 그만두면 거기까지 번 것만 받는다", async () => {
  const { ctx, p, errors } = await open(demoUrl); await closeAll(p); await game(p, (g) => { g.s.menus.yang = 1; g.s.staff.neighbor = 1; g.s.groupAt = 1e12; g.refresh(true); g.rideOut(); });
  await p.waitForSelector(".ride"); await p.waitForTimeout(1500); await game(p, (g) => { g.pause(); const real = Date.now, ms = 40_000; Date.now = () => real() + ms; g.resume(); });
  assert.ok(await p.$(".ride")); await p.click(".ride .btn"); await p.waitForSelector(".dialog"); await p.click("text=가게로"); assert.equal(await p.locator(".ride").count(), 0); assert.equal(await game(p, (g) => g.s.rides), 1);
  assert.deepEqual(errors, []); await ctx.close();
});

test("사기, 누르고 있기, 모자랄 때 안내", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  const buyYang = p.locator(".row", { hasText: "양념치킨" }).locator(".buy");
  await buyYang.tap({ force: true }); // 흐린 버튼(aria-disabled)도 누르면 얼마가 모자란지 알려 준다
  assert.match((await p.textContent(".toast"))!, /30만원 더 필요해요/);
  await game(p, (g) => { g.s.money = 10n ** 9n; g.refresh(); });
  await buyYang.tap();
  assert.equal(await game(p, (g) => g.s.menus.yang), 1);
  const b = (await p.locator(".row", { hasText: "후라이드" }).locator(".buy").boundingBox())!;
  await p.mouse.move(b.x + 20, b.y + 20); await p.mouse.down(); await p.waitForTimeout(1000); await p.mouse.up();
  const lv = await game(p, (g) => g.s.menus.fried);
  assert.ok(lv > 4 && lv < 14, `누르고 있기로 산 레벨 ${lv}`);
  await p.waitForTimeout(300);
  assert.equal(await game(p, (g) => g.s.menus.fried), lv, "손을 떼면 멈춘다");
  await p.click("text=10개"); await p.locator(".row", { hasText: "후라이드" }).locator(".buy").tap();
  assert.equal(await game(p, (g) => g.s.menus.fried), lv + 10);
  await ctx.close();
});

test("쉬었다 돌아오면 번 돈을 한 번만 받고, 창을 닫기 전에 꺼도 잃지 않는다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  await game(p, (g) => { g.s.menus.yang = 1; g.s.staff.neighbor = 5; g.pause(); const real = Date.now; (window as any).shift = 3 * 3600_000; Date.now = () => real() + (window as any).shift; g.resume(); });
  assert.match((await p.textContent(".dialog"))!, /3시간 0분/);
  const got = await money(p);
  assert.ok(got > 0n);
  await game(p, (g) => { g.pause(); g.resume(); });
  assert.ok((await money(p)) - got < got / 100n, "같은 시간을 두 번 받지 않는다");
  await p.reload(); await p.waitForFunction("window.game");
  assert.ok((await money(p)) >= got);
  await ctx.close();
});

test("단체 주문: 메뉴판이 바뀌고, 맞히면 보상, 끝나면 원래 화면", async () => {
  const { ctx, p, errors } = await open(demoUrl); await closeAll(p);
  await game(p, (g) => { g.s.menus.yang = 1; g.s.groupAt = 0; });
  await p.waitForSelector(".serve");
  await cook(p, 1); const b = (await p.locator(".stage").boundingBox())!; await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.9);
  assert.equal(await game(p, (g) => g.s.taps + g.s.heat), 0, "단체 주문 중에는 튀김기를 쓰지 않는다");
  for (let i = 0; i < 5; i++) { const n = await game(p, (g) => ({ fried: "후라이드", yang: "양념치킨" } as any)[g.s.group.wants[g.s.group.step]]); await p.locator(".serve", { hasText: n }).tap(); }
  assert.equal(await game(p, (g) => g.s.groupsDone), 1);
  await p.waitForSelector(".amount");
  await p.waitForSelector(".serve", { state: "detached" });
  assert.deepEqual(errors, []); await ctx.close();
});

/** 도화지 칸(130×160)을 화면 좌표로 바꿔 누른다. */
const tapUnit = async (p: Page, x: number, y: number) => { const b = (await p.locator(".stage").boundingBox())!; await p.touchscreen.tap(b.x + (x / 130) * b.width, b.y + (y / 160) * b.height); };

test("손님: 바삭하게 세 번 건지면 도감에 오르고, 도감에서 볼 수 있다", async () => {
  const { ctx, p, errors } = await open(demoUrl); await closeAll(p);
  await crisp(p, 3);
  await p.waitForSelector(".toast:has-text('마늘밭 이장님')");
  await p.click("nav button:has-text('지점')"); await p.locator(".row", { hasText: "손님 도감" }).locator(".buy").tap();
  assert.equal(await p.locator(".dex-cell").count(), 24); assert.equal(await p.locator(".dex-cell.unknown").count(), 23);
  await p.locator(".dex-cell").first().tap(); assert.match((await p.textContent(".dex-info"))!, /마늘밭 이장님/);
  await p.locator(".dex-cell").nth(3).tap(); assert.match((await p.textContent(".dex-info"))!, /\?\?\?/, "못 만난 손님의 이름은 숨긴다");
  assert.deepEqual(errors, []); await ctx.close();
});

test("황금 조각과 황금닭은 그 자리를 눌러야 맞는다", async () => {
  for (const height of [844, 568]) {
    const { ctx, p } = await open(demoUrl, { height, width: height === 568 ? 320 : 390 }); await closeAll(p);
    // 조각과 닭을 제자리에 세워 두고, 그림이 있는 곳과 없는 곳을 눌러 본다.
    await game(p, (g) => { g.s.sparkAt = g.s.henAt = 1e12; g.s.guestAt = 1e12; g.s.guest = null; const n = Date.now(); g.s.spark = { from: n - 6250, until: n + 3750, x: 0.86 }; });
    await tapUnit(p, 30, 125); assert.equal(await game(p, (g) => g.s.sparks), 0, "빗나가면 불만 세진다");
    await tapUnit(p, 95, 101); assert.equal(await game(p, (g) => g.s.sparks), 1, `황금 조각을 맞힘 (${height})`);
    await game(p, (g) => { const n = Date.now(); g.s.hen = { from: n - 22_500, until: n + 77_500, hits: 0 }; });
    await tapUnit(p, 118, 108); assert.equal(await game(p, (g) => g.s.hen.hits), 0);
    for (let i = 0; i < 8 && (await game(p, (g) => !!g.s.hen)); i++) { const [x, y] = await game(p, (g) => { const h = g.s.hen, at = (Date.now() - h.from) / (h.until - h.from); return [-8 + (at / 0.45) * 112 + Math.sin(h.hits * 2.1) * 6 + 14, 116]; }); await tapUnit(p, x!, y!); }
    assert.equal(await game(p, (g) => g.s.hensCaught), 1); assert.ok(await game(p, (g) => g.s.feverUntil > Date.now()), "잡으면 피버");
    await ctx.close();
  }
});

test("비법은 고르고 한 번 더 눌러 정하고, 껐다 켜도 같은 세 장이다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  await game(p, (g) => { g.s.taps = 9; g.s.menus.yang = g.s.menus.soy_hot = 1; });
  await p.waitForSelector(".pick:not([hidden])"); await p.waitForTimeout(1500);
  assert.equal(!!(await p.$(".dim")), false, "누르던 중에 갑자기 창이 뜨지 않는다"); await p.click(".pick");
  assert.equal(await p.locator("button.card").count(), 3);
  const first = await p.locator(".card b").allTextContents();
  await p.click(".dim .btn.main"); assert.match((await p.textContent(".dim .small"))!, /먼저 비법/); await p.click("text=나중에"); assert.equal(!!(await p.$(".dim")), false);
  await game(p, (g) => g.save()); await p.reload(); await p.click(".pick");
  assert.deepEqual(await p.locator(".card b").allTextContents(), first);
  await p.locator("button.card").nth(1).tap(); assert.equal(await game(p, (g) => g.s.cards.length), 0, "한 번 더 눌러야 정해진다"); await p.click("text=이걸로 할게요"); assert.equal(!!(await p.$(".dim")), false);
  assert.equal(await game(p, (g) => g.s.cards.length), 1);
  await ctx.close();
});

test("라이벌: 초읽기 → 대결 → 이기면 지점을 열 수 있고, 지면 다시 할 수 있다", async () => {
  const { ctx, p, errors } = await open(demoUrl); await closeAll(p);
  await game(p, (g) => { g.s.menus.yang = 5; g.s.stories = 1; g.s.money = 10n ** 12n; g.s.groupAt = 1e12; });
  await p.click("nav button:has-text('지점')"); await p.locator(".row", { hasText: "부산" }).locator(".buy").first().tap({ force: true });
  assert.match((await p.textContent(".toast"))!, /꽥사장을 먼저 이겨야/);
  await p.click(".buy.red"); await p.click("text=대결 시작"); await p.waitForSelector(".battle:not([hidden])");
  await cook(p, 1); await swipe(p); assert.equal(await game(p, (g) => g.s.battle.points), 0, "초읽기 중에는 세지 않는다");
  await game(p, (g) => { g.s.battle.startsAt = Date.now() - 29_000; g.s.battle.endsAt = Date.now() + 200; });
  await p.waitForSelector("text=아깝다!"); assert.equal(await game(p, (g) => g.s.rivals), 0);
  await p.click("text=다시 하기"); await game(p, (g) => { g.s.battle.startsAt = Date.now() - 100; g.s.battle.points = g.s.battle.goal - 400; });
  await cook(p, 1); await swipe(p);
  await p.waitForSelector("text=꽥사장에게 이겼어요!"); await p.click("text=좋아요");
  assert.equal(await game(p, (g) => g.s.trophies), 1);
  await p.locator(".row", { hasText: "부산" }).locator(".buy").first().tap(); await closeAll(p);
  assert.equal(await game(p, (g) => g.s.regions), 2);
  await game(p, (g) => { g.s.stories = 2; g.s.cards = ["strong_arm", "bargain"]; g.s.offer = []; g.battle(); g.pause(); g.resume(); });
  assert.equal(await game(p, (g) => g.s.battle), null, "앱을 내리면 대결을 멈춘다"); assert.equal(await game(p, (g) => g.s.battleLosses), 0);
  assert.deepEqual(errors, []); await ctx.close();
});

test("잠깐 나갔다 와도 귀한 손님과 단체 주문이 그대로 기다린다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  const away = () => game(p, (g) => { g.pause(); const real = Date.now, ms = 40_000; Date.now = () => real() + ms; g.resume(); });
  await game(p, (g) => { g.s.guest = { id: "ibis", want: "fried", need: 22, got: 18, hand: 18, until: Date.now() + 9000 }; });
  await away(); await p.waitForTimeout(200); assert.equal(await game(p, (g) => g.s.guest?.got), 18);
  await game(p, (g) => { g.s.guest = null; g.s.menus.yang = 1; g.s.groupAt = 0; }); await p.waitForSelector(".serve");
  await away(); await p.waitForTimeout(200); assert.ok(await game(p, (g) => !!g.s.group), "단체 주문이 그대로 있다");
  await ctx.close();
});

test("단체 주문을 키보드로 할 때 틀려도 초점이 사라지지 않는다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p); await p.focus(".tap");
  await game(p, (g) => { g.s.menus.yang = 1; g.s.groupAt = 0; }); await p.waitForSelector(".serve");
  assert.equal(await p.evaluate(() => document.activeElement?.className), "serve");
  const wrong = await game(p, (g) => (g.s.group.wants[0] === "fried" ? 1 : 0)); await p.locator(".serve").nth(wrong).focus(); await p.keyboard.press("Enter");
  assert.ok(await p.$(".serve.bad"), "틀렸다는 표시가 남아 있다"); await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.activeElement?.className), "serve");
  await ctx.close();
});

test("음악은 효과음과 따로 끌 수 있고 기억한다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  await p.click('[aria-label="설정"]'); await p.locator(".line", { hasText: "음악" }).locator(".btn").tap();
  assert.equal(await game(p, (g) => g.s.music), false); assert.equal(await game(p, (g) => g.s.sound), true);
  await p.reload(); await p.waitForFunction("window.game"); assert.equal(await game(p, (g) => g.d.sound.music), false);
  await ctx.close();
});

test("황금알: 할 일 보상 → 사기 → 쓰기 → 옷 입기까지 이어진다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  await game(p, (g) => { g.s.daily = { ...g.s.daily, taps: 500, upgrades: 20, group: 2 }; });
  await p.waitForSelector(".dot:has-text('!')"); await p.click('[aria-label="오늘의 할 일"]');
  for (let i = 0; i < 3; i++) await p.locator(".line .btn.main").first().click();
  assert.equal(await p.locator(".line .btn", { hasText: "받음" }).count(), 3);
  await closeAll(p);
  assert.equal(await p.textContent(".eggs b"), "15");
  await p.click("nav button:has-text('상점')");
  await p.locator(".row", { hasText: "황금 뒤집개" }).locator(".buy").first().click();
  assert.match((await p.textContent(".toast"))!, /5개가 더 필요/);
  await p.locator(".row", { hasText: "단골 선물 상자" }).locator(".buy").click(); await closeAll(p);
  assert.equal(await game(p, (g) => g.s.equip.outfit), "outfit_gyeseong");
  await p.locator(".row", { hasText: "황금 뒤집개" }).locator(".buy", { hasText: "쓰기" }).first().click();
  assert.ok(await game(p, (g) => g.s.spatulaUntil > Date.now() + 1_790_000));
  await p.locator(".row", { hasText: "단체 주문 전단지" }).locator(".buy").click(); await p.click(".dialog .btn.main");
  assert.equal(await p.textContent(".eggs b"), "55");
  await p.reload(); await p.waitForFunction("window.game");
  assert.equal(await p.textContent(".eggs b"), "55");
  await ctx.close();
});

test("저장이 막힌 브라우저에서도 게임은 되고, 사라진다고 알려 준다", async () => {
  const { ctx, p, errors } = await open(demoUrl, { init: () => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked"); } }); } });
  await closeAll(p); await crisp(p, 1);
  assert.equal(await money(p), 15_000n);
  await game(p, (g) => g.save());
  assert.match((await p.textContent(".toast"))!, /저장이 막혀/);
  assert.deepEqual(errors, []); await ctx.close();
});

test("창을 읽는 동안 단체 주문은 오지 않고, 이미 온 주문은 시간이 멈춘다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  await game(p, (g) => { g.s.menus.yang = 1; g.s.groupAt = 0; g.showMissions(); });
  await p.waitForTimeout(600);
  assert.equal(await game(p, (g) => g.s.group), null);
  await closeAll(p); await p.waitForSelector(".serve");
  await game(p, (g) => g.showMissions());
  const left = () => game(p, (g) => g.s.group.endsAt - Date.now()), a = await left(); await p.waitForTimeout(1000);
  assert.ok(Math.abs((await left()) - a) < 120, "남은 시간이 그대로여야 한다");
  await ctx.close();
});

test("할 일 창을 연 채 밤 12시가 지나면 어제 한 일로 오늘 보상을 받지 못한다", async () => {
  const { ctx, p } = await open(demoUrl); await closeAll(p);
  await game(p, (g) => { g.s.daily = { ...g.s.daily, taps: 500 }; g.showMissions(); const real = Date.now; Date.now = () => real() + 86_400_000; });
  await p.click(".line .btn.main");
  assert.match((await p.textContent(".toast"))!, /새 할 일이 시작/);
  assert.ok(await p.evaluate(() => { const t = document.querySelector<HTMLElement>(".toast")!, r = t.getBoundingClientRect(); t.style.pointerEvents = "auto"; return t.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), "알림이 창 뒤에 가려지지 않는다");
  assert.equal(await p.textContent(".eggs b"), "0");
  await ctx.close();
});

test("키보드와 화면 낭독기로도 할 수 있다", async () => {
  const { ctx, p } = await open(demoUrl);
  await p.keyboard.press("Tab"); await p.keyboard.press("Enter");
  assert.equal(!!(await p.$(".dim")), false);
  await p.focus(".tap"); await p.keyboard.press("Enter"); assert.ok(await game(p, (g) => g.s.heat > 0));
  for (const key of ["Enter", " "]) { await cook(p, 1); await p.focus(".vat"); await p.keyboard.press(key); }
  assert.equal(await game(p, (g) => g.s.taps), 2);
  const bad = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>("button")].filter((b) => b.offsetParent && (!(b.getAttribute("aria-label") || b.textContent!.trim()) || b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44)).map((b) => b.outerHTML.slice(0, 90)));
  assert.deepEqual(bad, []);
  await ctx.close();
});

test("작은 화면과 큰 글자 단위에서도 글자가 칸을 넘지 않는다", async () => {
  for (const [width, height] of [[320, 568], [360, 640], [390, 664], [412, 915], [768, 1024]] as const) {
    const { ctx, p } = await open(demoUrl, { width, height }); await closeAll(p);
    await game(p, (g) => { for (const k in g.s.menus) g.s.menus[k] = 333; g.s.cards = ["strong_arm", "bargain", "famous", "big_tip", "scholar", "long_combo"]; g.s.rivals = 5; for (const k in g.s.staff) g.s.staff[k] = 111; g.s.fryer = 77; g.s.regions = 6; g.s.stories = 6; g.s.legacy = 9; g.s.money = 9_999n * 10n ** 32n; g.d.wallet.demoGrant({ eggs: 12_345 }, "x"); for (const k in g.s.pantry) g.s.pantry[k] = 99; g.s.taps = 9; g.refresh(true); });
    for (const tab of ["메뉴판", "가족", "연구", "지점", "상점"]) {
      await p.click(`nav button:has-text('${tab}')`);
      const over = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>(".money b,.eggs b,h3,.row p,.buy,.skill,nav button")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      assert.deepEqual(over, [], `${width}x${height} ${tab}`);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById("app")!.scrollHeight <= innerHeight + 1), `${width}x${height} ${tab} 화면이 넘침`);
    }
    await game(p, (g) => { let i = 0; for (const k in g.s.guests) g.s.guests[k] = [120, 3, 22, 1][i++ % 4]; g.go("region"); });
    for (const [open, close] of [[".row:has-text('손님 도감') .buy", ".dim .btn"], [".row:has-text('내 비법') .buy", ".dim .btn"], [".buy.red", ".dim .btn"], [".row:has-text('양념 만들기') .buy", ".dim .btn"], [".row:has-text('양념책') .buy", ".dim .btn"], [".skill.go", ".dim .btn"]] as const) {
      if (open.includes("양념")) await game(p, (g) => { g.s.sauces = ["granny", "potato_butter", "blood_orange", "mars"].filter((x) => x); g.go("research"); });
      await p.click(open); await p.waitForSelector(".dim");
      const bad = await p.evaluate(() => { const d = document.querySelector(".dialog")!.getBoundingClientRect(); return [...document.querySelectorAll<HTMLElement>(".dialog h2,.dialog h3,.dialog p,.dialog span,.dialog .btn")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent).concat(d.top < 0 || d.bottom > innerHeight || d.right > innerWidth ? ["창이 화면을 벗어남"] : []); });
      assert.deepEqual(bad, [], `${width}x${height} ${open}`); await p.click(close);
    }
    await ctx.close();
  }
});

test("느린 폰(4배 느리게)에서도 부드럽다", async () => {
  const { ctx, p } = await open(demoUrl), cdp = await ctx.newCDPSession(p); await closeAll(p);
  await game(p, (g) => { for (const k in g.s.menus) g.s.menus[k] = 50; g.s.cards = Array(6).fill("strong_arm"); for (const k in g.s.staff) g.s.staff[k] = 50; g.s.regions = 6; g.refresh(true); g.rush(); });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const gaps = await p.evaluate(() => new Promise<number[]>((ok) => { const a: number[] = []; let last = performance.now(); const end = last + 3000; const f = (t: number) => { a.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else ok(a.slice(5)); }; requestAnimationFrame(f); const s = document.querySelector(".tap")!; const i = setInterval(() => { s.dispatchEvent(new PointerEvent("pointerdown", { clientX: 180, clientY: 300, button: 0 })); if (performance.now() > end) clearInterval(i); }, 120); }));
  gaps.sort((a, b) => a - b); const p95 = gaps[Math.floor(gaps.length * 0.95)]!, avg = gaps.reduce((a, b) => a + b) / gaps.length;
  console.log(`  프레임 평균 ${avg.toFixed(1)}ms, 느린 5% ${p95.toFixed(1)}ms`);
  assert.ok(avg < 34, `평균 ${avg}`);
  await ctx.close();
});

test("출시 구성: 서버에 저장하고, 번호로 새 폰에 옮기고, 옛 폰은 멈춘다", async () => {
  const a = await open(liveUrl); await closeAll(a.p);
  await a.p.waitForFunction("localStorage.getItem('nct.token')");
  assert.equal(await a.p.evaluate("document.body.textContent.includes('체험판')"), false);
  await game(a.p, (g) => { g.s.money = 777_777n; g.s.earnedAll = 777_777n; g.s.taps = 50; g.s.daily = { ...g.s.daily, taps: 500 }; });
  await a.p.waitForSelector(".dot:has-text('!')"); await a.p.click('[aria-label="오늘의 할 일"]'); await a.p.click(".line .btn.main"); await a.p.waitForSelector("text=받음"); await closeAll(a.p);
  await a.p.waitForFunction("document.querySelector('.eggs b').textContent === '5'");
  await a.p.click('[aria-label="설정"]'); await a.p.click("text=번호 만들기"); await a.p.waitForSelector(".big");
  const code = (await a.p.textContent(".big"))!;
  const b = await open(liveUrl); await closeAll(b.p);
  await b.p.click('[aria-label="설정"]'); await b.p.click("text=번호 넣기");
  await b.p.fill(".field", "AAAAA-AAAAA"); await b.p.click(".dialog .btn.main"); await b.p.waitForSelector(".toast:has-text('번호가 틀렸')");
  await b.p.fill(".field", code); await b.p.click(".dialog .btn.main");
  await b.p.waitForSelector("text=어느 가게로 이어 갈까요?"); await b.p.click("text=다른 폰으로");
  assert.ok((await money(b.p)) >= 777_777n); assert.equal(await b.p.textContent(".eggs b"), "5");
  await game(a.p, (g) => g.push()); // 옛 폰은 멈추고 무엇을 할지 묻는다
  await a.p.waitForSelector("text=이 폰의 가게는 옮겨졌어요");
  const stopped = await money(a.p); await a.p.waitForTimeout(400);
  assert.equal(await money(a.p), stopped);
  await a.p.click("text=번호 넣기"); await a.p.click("text=그만두기"); await a.p.waitForSelector("text=이 폰의 가게는 옮겨졌어요");
  await a.p.click("text=새로 시작"); await a.p.waitForSelector("text=장사 시작");
  assert.equal(await a.p.textContent(".eggs b"), "0");
  await closeAll(a.p); await a.p.waitForFunction("localStorage.getItem('nct.token')");
  assert.deepEqual([...a.errors, ...b.errors], []);
  await a.ctx.close(); await b.ctx.close();
});

test("출시 구성: 서버가 멈춰도 게임은 계속되고, 돌아오면 이어서 저장한다", async () => {
  down = true;
  const { ctx, p, errors } = await open(liveUrl); await closeAll(p);
  await crisp(p, 1);
  assert.equal(await money(p), 15_000n);
  await game(p, (g) => g.push());
  await game(p, (g) => { g.s.stories = 1; g.showStory(0, "growth"); });
  await p.waitForSelector("text=인터넷에 연결되면 황금알을 받아요."); await closeAll(p);
  assert.equal(await p.textContent(".eggs b"), "0");
  down = false;
  await game(p, (g) => g.push());
  await game(p, (g) => g.claimStories());
  assert.equal(await p.textContent(".eggs b"), "10", "연결이 돌아오면 이야기 보상을 받는다");
  assert.equal(await p.evaluate("localStorage.getItem('nct.cloud.rev')"), "1");
  assert.deepEqual(errors, []); await ctx.close();
});

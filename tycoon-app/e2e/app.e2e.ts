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
const closeAll = async (p: Page) => { for (let i = 0; i < 6 && (await p.$(".dim")); i++) await p.click(".dim .actions .btn:last-child"); };
const money = (p: Page) => game(p, (g) => String(g.s.money)).then(BigInt);

test("처음 켜면 이야기 → 누르면 바로 돈이 오르고, 새로고침해도 남는다", async () => {
  const { ctx, p, errors } = await open(demoUrl);
  assert.equal(await p.textContent(".dialog h2"), "나이스치킨 타이쿤");
  await closeAll(p);
  for (let i = 0; i < 10; i++) { await p.touchscreen.tap(180, 300); await p.waitForTimeout(60); }
  assert.equal(await money(p), 15_000n);
  assert.match((await p.textContent(".money b"))!, /1.5만원/);
  await p.reload(); await p.waitForFunction("window.game");
  assert.equal(await money(p), 15_000n);
  assert.equal(await p.$(".dim"), null, "다시 켰을 때 첫 이야기가 또 나오지 않는다");
  assert.deepEqual(errors, []); await ctx.close();
});

test("두 손가락은 두 번으로 세고, 창이 떠 있을 때는 뒤가 눌리지 않는다", async () => {
  const { ctx, p } = await open(demoUrl), cdp = await ctx.newCDPSession(p);
  await p.touchscreen.tap(180, 60); // 창 바깥을 눌러도 첫 이야기는 닫히지 않는다
  assert.equal(await game(p, (g) => g.s.taps), 0);
  await closeAll(p);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 120, y: 300, id: 0 }, { x: 260, y: 300, id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.equal(await game(p, (g) => g.s.taps), 2);
  await ctx.close();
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
  const before = await game(p, (g) => g.s.taps);
  await p.touchscreen.tap(180, 440);
  assert.equal(await game(p, (g) => g.s.taps), before, "단체 주문 중에는 화면 누르기를 세지 않는다");
  for (let i = 0; i < 5; i++) { const n = await game(p, (g) => ({ fried: "후라이드", yang: "양념치킨" } as any)[g.s.group.wants[g.s.group.step]]); await p.locator(".serve", { hasText: n }).tap(); }
  assert.equal(await game(p, (g) => g.s.groupsDone), 1);
  await p.waitForSelector(".amount");
  assert.equal(await p.locator(".serve").count(), 0);
  assert.deepEqual(errors, []); await ctx.close();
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
  await closeAll(p); await p.touchscreen.tap(180, 300);
  assert.equal(await money(p), 1_500n);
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
  assert.equal(await p.textContent(".eggs b"), "0");
  await ctx.close();
});

test("키보드와 화면 낭독기로도 할 수 있다", async () => {
  const { ctx, p } = await open(demoUrl);
  await p.keyboard.press("Tab"); await p.keyboard.press("Enter");
  assert.equal(await p.$(".dim"), null);
  await p.focus(".tap"); await p.keyboard.press("Enter"); await p.keyboard.press(" ");
  assert.equal(await game(p, (g) => g.s.taps), 2);
  const bad = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>("button")].filter((b) => b.offsetParent && (!(b.getAttribute("aria-label") || b.textContent!.trim()) || b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44)).map((b) => b.outerHTML.slice(0, 90)));
  assert.deepEqual(bad, []);
  await ctx.close();
});

test("작은 화면과 큰 글자 단위에서도 글자가 칸을 넘지 않는다", async () => {
  for (const [width, height] of [[320, 568], [360, 640], [390, 664], [412, 915], [768, 1024]] as const) {
    const { ctx, p } = await open(demoUrl, { width, height }); await closeAll(p);
    await game(p, (g) => { for (const k in g.s.menus) g.s.menus[k] = 333; for (const k in g.s.staff) g.s.staff[k] = 111; g.s.fryer = 77; g.s.regions = 6; g.s.stories = 6; g.s.legacy = 9; g.s.money = 9_999n * 10n ** 32n; g.d.wallet.demoGrant({ eggs: 12_345 }, "x"); g.refresh(true); });
    for (const tab of ["메뉴판", "가족", "연구", "지점", "상점"]) {
      await p.click(`nav button:has-text('${tab}')`);
      const over = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>(".money b,.eggs b,h3,.row p,.buy,.skill,nav button")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      assert.deepEqual(over, [], `${width}x${height} ${tab}`);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById("app")!.scrollHeight <= innerHeight + 1), `${width}x${height} ${tab} 화면이 넘침`);
    }
    await ctx.close();
  }
});

test("느린 폰(4배 느리게)에서도 부드럽다", async () => {
  const { ctx, p } = await open(demoUrl), cdp = await ctx.newCDPSession(p); await closeAll(p);
  await game(p, (g) => { for (const k in g.s.menus) g.s.menus[k] = 50; for (const k in g.s.staff) g.s.staff[k] = 50; g.s.regions = 6; g.refresh(true); g.rush(); });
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
  for (let i = 0; i < 5; i++) await p.touchscreen.tap(180, 300);
  assert.equal(await money(p), 7_500n);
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

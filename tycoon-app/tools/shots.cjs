// 화면을 실제로 열어 사진을 찍는다. node tools/shots.cjs [너비] [높이] [출력 폴더]
const { chromium } = require("playwright"), http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const [w = 390, h = 844, out = "test-results/shots"] = process.argv.slice(2), root = path.resolve("apps/client/dist/test");
(async () => {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === "/" ? "index.html" : q.url.split("?")[0]); fs.readFile(f, (e, d) => (e ? r.writeHead(404).end() : r.writeHead(200, { "content-type": type[path.extname(f)] ?? "text/plain" }).end(d))); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ["--no-sandbox"] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: true }), errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  let n = 0; const shot = async (name, wait = 250) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${String(++n).padStart(2, "0")}-${name}.png` }); };
  const g = (f, a) => p.evaluate(f, a), close = async () => { for (let i = 0; i < 9 && (await p.$(".dim")); i++) { if (await p.$(".dim button.card")) await p.click(".dim button.card"); await p.click(".dim .actions .btn:last-child"); } };
  const taps = async (k, y = 0.42) => { for (let i = 0; i < k; i++) { await p.touchscreen.tap(w * 0.45 + (i % 5) * 9, h * y); await p.waitForTimeout(45); } };
  await close(); await shot("start", 500); await taps(7); await shot("tapping", 30); await taps(4); await shot("new-guest", 120);
  await g(() => { game.s.sparkAt = 0; game.s.comboAt = Date.now(); }); await shot("spark", 750);
  await g(() => { game.s.guest = { id: "ibis", want: "fried", need: 22, got: 9, hand: 9, until: Date.now() + 15000 }; game.guestCome("ibis"); }); await shot("star-guest", 500);
  await g(() => { game.s.menus.yang = 9; game.s.menus.fried = 14; game.s.staff.neighbor = 4; game.s.staff.ato = 2; game.s.money = 9000000n; game.s.feverGauge = 149; game.refresh(true); }); await taps(9); await shot("fever", 60);
  await g(() => { game.s.feverUntil = 0; game.s.comboAt = Date.now(); game.s.henAt = 0; }); await shot("hen", 1500);
  await g(() => { game.s.hen = null; game.s.menus.soy_hot = 1; }); await shot("pick-button", 400); await p.click(".pick"); await p.click(".card >> nth=1"); await shot("cards", 200); await close();
  await g(() => { game.s.hen = null; game.s.group = { kind: "memory", wants: ["fried", "yang", "soy_hot", "yang", "fried"], step: 2, missed: 0, hideAt: Date.now() - 1, endsAt: Date.now() + 15000 }; game.refresh(true); }); await shot("memory-order");
  await g(() => { game.s.group = { kind: "speed", wants: ["fried", "yang", "soy_hot", "yang", "fried", "fried", "yang", "soy_hot", "yang"], step: 3, missed: 0, hideAt: 0, endsAt: Date.now() + 9000 }; game.refresh(true); }); await shot("speed-order");
  await g(() => { game.s.group = null; game.s.stories = 1; game.go("region"); }); await shot("region-tab"); await p.click(".buy.red"); await shot("rival-intro");
  await p.click(".dim .btn:last-child"); await shot("battle-count", 700); await p.waitForTimeout(2600); await taps(24); await shot("battle", 40);
  await g(() => { game.s.battle.points = game.s.battle.goal - 1; }); await taps(1); await shot("battle-win", 300); await close();
  await g(() => { for (const [i, k] of Object.keys(game.s.guests).entries()) game.s.guests[k] = [120, 3, 22, 0, 1, 1, 0, 0][i % 8]; game.refresh(true); }); await p.click(".row:has-text('손님 도감') .buy"); await p.click(".dex-cell >> nth=2"); await shot("dex"); await close();
  for (const name of ["busan", "seoul", "japan", "usa", "mars"]) { await g(() => game.demoSkip()); await close(); await p.waitForTimeout(300); if (await p.isVisible(".pick")) await p.click(".pick"); await close(); await g(() => { game.go("menu"); game.s.guest = null; game.s.guestAt = 0; }); await shot(name, 500); }
  await g(() => { for (const k in game.s.menus) game.s.menus[k] ||= 1; const m = Object.keys(game.s.menus).slice(-4); game.s.group = { kind: "speed", wants: [0, 1, 2, 3, 0, 1, 2, 3, 0].map((i) => m[i]), step: 2, missed: 0, hideAt: 0, endsAt: Date.now() + 9000 }; game.refresh(true); }); await shot("late-order"); await g(() => { game.s.group = null; });
  await g(() => { game.s.equip = { outfit: "outfit_night", sign: "sign_neon" }; game.applyLook(); game.s.rivals = 5; game.s.stories = 6; game.battle(); game.s.battle.startsAt = Date.now() - 12000; game.s.battle.endsAt = Date.now() + 18000; game.s.battle.points = 60000; game.s.sparkAt = 1e12; game.s.spark = { from: Date.now() - 200, until: Date.now() + 1500, x: 0.5, burnt: true }; }); await shot("mars-battle", 300);
  await g(() => { game.s.battle.endsAt = Date.now() + 10; }); await p.waitForSelector(".dim"); await shot("battle-lose", 200); await p.click(".dim .btn:first-child");
  await p.click('[aria-label="설정"]'); await shot("settings");
  const over = await g(() => [...document.querySelectorAll("h3,p,.buy,.serve,.pick,.group,.wants,.skill,.name,.btn,.card span")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ":" + e.textContent.slice(0, 30)));
  console.log("오류:", errs.length ? errs : "없음", "/ 넘친 글자:", over.length ? over : "없음");
  await b.close(); srv.close();
})();

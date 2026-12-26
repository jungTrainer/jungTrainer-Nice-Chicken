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
  // 튀김기를 위로 민다
  const cdp = await p.context().newCDPSession(p);
  const swipe = async (k, wait = 0) => { const b = await p.locator(".vat").nth(k).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height * 0.6; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 3, y: y - 34 }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(wait); };
  const cook = (...ps) => g((ps) => { game.s.actAt = Date.now(); game.s.simmerUntil = 0; ps.forEach((q, i) => { game.s.vats[i].wait = 0; game.s.vats[i].p = q; }); }, ps);
  await close(); await p.waitForTimeout(3600); await shot("first-crisp", 100); await swipe(0); await shot("first-scoop", 90);
  await g(() => { game.s.taps = 7; game.refresh(); }); await shot("fire-hint", 200); await g(() => { game.s.taps = 20; game.s.combo = 13; }); await cook(0.3, 0.8, 1.3); await shot("three-vats", 60); await cook(1, 1.49, 0.2); await shot("burnt", 330);
  await g(() => { game.s.menus.yang = 9; game.s.menus.fried = 14; game.s.staff.neighbor = 4; game.s.staff.ato = 2; game.s.menus.soy_hot = 1; game.s.money = 9000000n; game.s.cards = ["famous"]; game.s.offer = []; game.s.guest = { id: "ibis", want: "yang", need: 19, got: 9, hand: 9, until: Date.now() + 15000 }; game.guestCome("ibis"); game.refresh(true); });
  await p.waitForTimeout(500); await cook(0.99, 0.6, 0.9); await swipe(0); await shot("star-guest", 70);
  await g(() => { game.s.sparkAt = 0; }); await cook(0.2, 0.5, 0.1); await shot("spark", 620);
  await g(() => { game.s.guest = null; game.s.spark = null; game.s.sparkAt = 1e12; game.s.actAt = Date.now(); game.s.henAt = 0; }); await shot("hen", 1500);
  await g(() => { game.s.hen = null; game.s.henAt = 1e12; game.s.feverGauge = 149; game.s.offer = ["big_tip", "bargain", "strong_arm"]; game.refresh(true); }); await cook(1, 0.8, 0.9); await swipe(0); await shot("fever", 200);
  await g(() => { game.s.feverUntil = 0; }); await p.click(".pick"); await p.click(".card >> nth=1"); await shot("cards", 200); await close();
  await g(() => { game.go("research"); }); await shot("research-tab", 150); await g(() => { game.s.pantry = { ...game.s.pantry, garlic: 3, chili: 2, honey: 4, soy: 0 }; });
  await p.click(".row .buy >> nth=0"); await p.click(".ing >> nth=0"); await p.click(".ing >> nth=2"); await shot("mix", 200); await p.click(".dim .btn.main"); await shot("mix-found", 900); await p.click("text=이 양념 바르기"); await p.click(".dim .actions .btn:first-child"); await p.click(".row:has-text('양념책') .buy"); await shot("sauce-book"); await close();
  await p.click(".skill.go"); await shot("ride-ask"); await p.click(".dim .btn.main"); await shot("ride-go", 500);
  const ride = async (ms) => { for (let t = Date.now(); Date.now() - t < ms; ) { await p.waitForTimeout(60); } };
  await ride(6500); await shot("ride-1", 0); await p.click(".ride .btn"); await shot("ride-done", 200); await p.click(".dim .btn:first-child");
  await g(() => { game.s.group = { kind: "speed", wants: ["fried", "yang", "soy_hot", "yang", "fried", "fried", "yang", "soy_hot", "yang"], step: 3, missed: 0, hideAt: 0, endsAt: Date.now() + 9000 }; game.refresh(true); }); await shot("speed-order");
  await g(() => { game.s.group = null; game.s.stories = 1; game.go("region"); }); await p.click(".buy.red"); await shot("rival-intro"); await p.click(".dim .btn:last-child"); await p.waitForTimeout(3300);
  await g(() => { game.s.battle.points = 30000; game.s.vats.forEach((v, i) => { v.wait = 0; v.p = [1, 0.75, 1.35][i]; }); }); await swipe(0); await shot("battle", 60); await g(() => { game.s.battle.points = game.s.battle.goal - 1; game.s.vats[1].wait = 0; game.s.vats[1].p = 1; }); await swipe(1); await shot("battle-win", 300); await close();
  for (const name of ["busan", "seoul", "japan", "usa", "mars"]) {
    await g(() => game.demoSkip()); await close(); await p.waitForTimeout(300); if (await p.isVisible(".pick")) await p.click(".pick"); await close(); await g(() => { game.go("menu"); game.s.guest = null; game.s.guestAt = 0; }); await p.waitForTimeout(350); await cook(0.99, 0.4, 0.85); await shot(name, 60);
    await g(() => { game.s.ride = { day: "", used: 0 }; game.rideOut(); }); await p.waitForTimeout(900); await ride(5200); await shot(name + "-ride", 0); await p.click(".ride .btn"); await p.waitForTimeout(150); await p.click(".dim .btn:first-child");
  }
  await g(() => { game.s.equip = { outfit: "outfit_night", sign: "sign_neon" }; game.applyLook(); game.s.rivals = 5; game.s.stories = 6; game.s.group = null; game.battle(); game.s.battle.startsAt = Date.now() - 12000; game.s.battle.endsAt = Date.now() + 18000; game.s.battle.points = 40000; game.s.vats.forEach((v, i) => { v.wait = 0; v.p = [0.98, 0.5, 1.3][i]; }); }); await shot("mars-battle", 200);
  await g(() => { game.s.battle.endsAt = Date.now() + 10; }); await p.waitForSelector(".dim"); await p.click(".dim .btn:first-child");
  await p.click('[aria-label="설정"]'); await shot("settings");
  const over = await g(() => [...document.querySelectorAll("h3,p,.buy,.serve,.pick,.group,.wants,.sauce span,.ing span,.clue p,.skill,.name,.btn,.card span")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ":" + e.textContent.slice(0, 30)));
  console.log("오류:", errs.length ? errs : "없음", "/ 넘친 글자:", over.length ? over : "없음");
  await b.close(); srv.close();
})();

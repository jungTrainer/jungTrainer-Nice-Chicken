// 화면을 실제로 열어 사진을 찍는다. node tools/shots.cjs [너비] [높이] [출력 폴더]
const { chromium } = require("playwright"), http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const [w = 390, h = 844, out = "test-results/shots"] = process.argv.slice(2), root = path.resolve("apps/client/dist/test");
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === "/" ? "index.html" : q.url.split("?")[0]); fs.readFile(f, (e, d) => (e ? r.writeHead(404).end() : r.writeHead(200, { "content-type": type[path.extname(f)] ?? "text/plain" }).end(d))); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ["--no-sandbox"] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: true }), errs = [];
  p.on("requestfailed", (r) => errs.push("실패 " + r.url())); p.on("response", (r) => { if (r.status() >= 400) errs.push(r.status() + " " + r.url()); });
  p.on("pageerror", (e) => errs.push(e.message)); p.on("response", (r) => r.status() >= 400 && errs.push(r.url())); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const shot = async (n) => { await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${n}.png` }); };
  const g = (f, a) => p.evaluate(f, a), close = async () => { while (await p.$(".dim")) await p.click(".dim .actions .btn:last-child"); };
  await shot("01-first"); await close(); await shot("02-start");
  for (let i = 0; i < 26; i++) { await p.touchscreen.tap(w / 2 + (i % 5) * 12, h * 0.33); await p.waitForTimeout(60); }
  await shot("03-tap");
  await g(() => { game.s.money = 9000000n; game.s.menus.yang = 7; game.s.menus.fried = 12; game.s.staff.neighbor = 3; game.s.earned = 1n; game.refresh(true); });
  await shot("04-menu"); await p.click("nav button:nth-child(2)"); await g(() => game.say("neighbor")); await shot("05-family");
  await g(() => { game.s.groupAt = 0; }); await p.waitForTimeout(400); await shot("06-group");
  for (let i = 0; i < 5; i++) { const n = await g(() => { const s = game.s; return s.group ? [...document.querySelectorAll(".serve")].findIndex((x) => x.textContent === { fried: "후라이드", yang: "양념치킨", soy_hot: "간장매운맛" }[s.group.wants[s.group.step]]) : -1; }); if (n >= 0) await p.click(`.serve >> nth=${n}`); if (i === 2) await shot("07-group-mid"); }
  await shot("08-group-done");
  await g(() => { game.demoSkip(); }); await shot("09-busan-story"); await close();
  await g(() => { game.demoSkip(); }); await close(); await p.click("nav button:nth-child(3)"); await p.click(".buy.green"); await shot("10-seoul-research");
  await g(() => { game.demoSkip(); }); await close(); await p.click("nav button:nth-child(4)"); await shot("11-tokyo-region");
  await g(() => { game.demoSkip(); }); await close(); await p.click("nav button:nth-child(5)"); await shot("12-ny-shop");
  await g(() => { document.querySelector(".list").scrollTop = 330; }); await shot("13-shop-outfit");
  await g(() => { game.demoGift(); }); await shot("14-gift"); await close();
  await g(() => { game.demoSkip(); }); await close(); await g(() => { game.s.equip = { outfit: "outfit_space", sign: "sign_neon" }; game.applyLook(); game.s.combo = 60; game.s.comboAt = Date.now() + 5000; game.rush(); game.jackpot(); }); await p.click("nav button:nth-child(1)"); await shot("15-mars");
  await p.click('[aria-label="설정"]'); await shot("16-settings"); await close();
  await p.click('[aria-label="오늘의 할 일"]'); await shot("17-missions"); await close();
  await g(() => { game.s.stories = 6; game.showEnding(); }); await shot("18-ending"); 
  for (let i = 0; i < 6; i++) await p.click(".dim .btn:last-child"); await shot("19-ending-last"); await p.click(".dim .btn:last-child"); await shot("20-second-run");
  await g(() => { game.showStory(0, "growth"); }); await shot("21-story"); await close();
  const over = await g(() => [...document.querySelectorAll("h3,p,.buy,.serve,.skill,.name,.btn,nav button")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ":" + e.textContent.slice(0, 30)));
  console.log("오류:", errs.length ? errs : "없음", "/ 넘친 글자:", over.length ? over : "없음");
  await b.close(); srv.close();
})();

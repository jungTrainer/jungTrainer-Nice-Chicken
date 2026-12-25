// 신규 저장의 초반을 실제 tick()/serveByMenu()/구매 함수로 진행해 해금 시각을 잰다(CI 임계값 아님).
// 사용: node scripts/measure-early-game.cjs [비교할 트리] [분=30]
const fs = require("node:fs"), http = require("node:http"), path = require("node:path");
const { chromium } = require("playwright");
const PLAYERS = {
  // 읽는 시간(초), 한 번 서빙하는 간격(초), 구매를 확인하는 간격(초), 메뉴만 위해 저축하는지
  "빠른 저축형": { read: 0, tap: 1.1, shop: 1, saver: true },
  "보통 저축형": { read: 10, tap: 2.5, shop: 5, saver: true },
  "보통 혼합형": { read: 10, tap: 2.5, shop: 15, saver: false },
  "느긋한 혼합형": { read: 20, tap: 5, shop: 30, saver: false },
};
(async () => {
  const root = path.resolve(process.argv[2] || "."), minutes = Number(process.argv[3] || 30);
  const types = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css" };
  const server = http.createServer((req, res) => {
    const file = path.join(root, new URL(req.url, "http://x").pathname.replace(/^\/$/, "/index.html"));
    fs.readFile(file, (err, data) => err ? res.writeHead(404).end()
      : res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" }).end(data));
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const out = {};
  let browser;
  try {
    browser = await chromium.launch(require("./browser-options.cjs").browserOptions());
    for (const [name, player] of Object.entries(PLAYERS)) {
      const runs = [];
      for (const seed of [1, 2, 3]) {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Seoul" });
        const page = await context.newPage(), errors = [];
        page.on("pageerror", e => errors.push(e.message));
        await page.route("https://**", r => r.abort());
        await page.addInitScript(() => {
          window.testNow = Date.UTC(2026, 9, 12, 3);
          Date.now = () => window.testNow;
          requestAnimationFrame = () => 1; cancelAnimationFrame = () => {};
        });
        await page.goto("http://127.0.0.1:" + server.address().port);
        await page.waitForFunction(() => typeof SessionOwner !== "undefined" && SessionOwner.canTick(), null, { polling: 100 });
        runs.push(await page.evaluate(({ player, seed, minutes }) => {
          let s = seed * 7919;
          Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
          save = () => true; // 측정에서만 디스크 쓰기를 생략한다.
          document.getElementById("saveName").click(); state.soundOn = false;
          const r = { mode: state.campaign.mode, menus: {}, story: null, busan: null, exchange: null, servedByPlayer: 0, waiting: [], idleTaps: 0, taps: 0 };
          let nextTap = player.read, nextShop = player.read;
          for (let t = 0; t < minutes * 60; t += 0.1) {
            window.testNow += 100; tick(0.1);
            if (t >= nextTap) {
              nextTap += player.tap; r.taps++;
              const c = state.customers.find(x => x.id === state.selectedCustomerId && x.state !== "leaving") || state.customers.find(x => x.state !== "leaving");
              if (c) { state.selectedCustomerId = c.id; serveByMenu(c.menuId, "player"); r.servedByPlayer++; } else r.idleTaps++;
            }
            if (t >= nextShop) {
              nextShop += player.shop;
              const buy = id => (state.upgrades[id] || 0) < UPGRADES.find(u => u.id === id).maxLevel && moneyCompare(state.money, upgradeCost(id)) >= 0 && (buyUpgrade(id), true);
              if (buy("menuUnlock")) r.menus[state.upgrades.menuUnlock + 1] = +(t / 60).toFixed(1);
              if (!player.saver) {
                const u = UPGRADES.filter(u => u.id !== "menuUnlock" && (state.upgrades[u.id] || 0) < u.maxLevel)
                  .sort((a, b) => moneyCompare(upgradeCost(a.id), upgradeCost(b.id)))[0];
                if (u) buy(u.id);
              }
            }
            const waiting = state.customers.filter(c => c.state !== "leaving").length;
            if (Math.round(t * 10) % 10 === 0 && t < 180) r.waiting.push(waiting);
            if (r.exchange === null && Math.round(t * 10) % 10 === 0 && CouponPolicy.quote().allowed) r.exchange = +(t / 60).toFixed(1);
            if (r.story === null && state.campaign.regions.changnyeong?.unlockedAt) r.story = +(t / 60).toFixed(1);
            if (r.busan === null && Campaign.canUnlockRegion("busan") && moneyCompare(state.money, getRegionUnlockCost("busan")) >= 0) r.busan = +(t / 60).toFixed(1);
            for (const m of [1, 3, 5, 10]) if (Math.abs(t - m * 60) < 0.05) r["money" + m] = Number(state.money);
          }
          r.avgWaitingFirst3Min = +(r.waiting.reduce((a, b) => a + b, 0) / r.waiting.length).toFixed(2);
          delete r.waiting; r.level = state.level; r.rep = +state.rep.toFixed(2);
          return r;
        }, { player, seed, minutes }));
        if (errors.length) throw Error(errors.join("\n"));
        await context.close();
      }
      out[name] = runs;
    }
  } finally { await browser?.close(); server.close(); }
  console.log(JSON.stringify({ root: path.basename(root), minutes, players: PLAYERS, results: out }, null, 1));
})().catch(e => { console.error(e); process.exitCode = 1; });

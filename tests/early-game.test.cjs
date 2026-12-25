const assert = require("node:assert/strict");
const { test } = require("node:test");
const { harness, NOW } = require("./helpers/game.cjs");
const { game, fixture } = harness();
const DAY = 86400000;

test("fresh start and explicit reset use easy; saves without a mode and chosen modes stay as they were", async () => {
  await game(null, async p => {
    assert.deepEqual(await p.evaluate(() => [state.campaign.mode, state.campaign.version, defaultState().campaign.mode]), ["easy", 1, "legacy"]);
    await p.locator("#saveName").tap();
    await p.reload();
    await p.waitForFunction(() => typeof SessionOwner !== "undefined" && SessionOwner.canTick(), null, { polling: 100 });
    assert.equal(await p.evaluate(() => state.campaign.mode), "easy");
  });
  const old = fixture(); delete old.campaign;
  await game(old, async p => {
    assert.equal(await p.evaluate(() => state.campaign.mode), "legacy");
    const coupons = await p.evaluate(() => JSON.stringify([state.coupons, state.couponLedger.stamps, state.couponLedger.lots]));
    assert.equal(await p.evaluate(() => resetGame()), true);
    assert.equal(await p.evaluate(() => state.campaign.mode), "easy");
    assert.equal(await p.evaluate(() => state.couponLedger.welcomeEligible), false);
    assert.equal(await p.evaluate(() => JSON.stringify([{ drink: 0, veg: 0 }, state.couponLedger.stamps, state.couponLedger.lots])), coupons);
  });
  await game(fixture({ campaign: { version: 1, mode: "normal", selectedAt: NOW, regions: {} } }), async p =>
    assert.equal(await p.evaluate(() => state.campaign.mode), "normal"));
});

test("only Changnyeong's 2nd and 3rd menu prices change; purchase charges the exact won and the preview shows it", async () =>
  game(fixture({ money: 2300000 }), async p => {
    const r = await p.evaluate(() => {
      const quote = Array.from({ length: 8 }, (_, level) => upgradeCost("menuUnlock", level));
      state.money = 299999; buyUpgrade("menuUnlock"); const short = [state.money, state.upgrades.menuUnlock || 0];
      state.money = 2300000; buyUpgrade("menuUnlock"); const second = [state.money, state.upgrades.menuUnlock];
      buyUpgrade("menuUnlock"); const third = [state.money, state.upgrades.menuUnlock];
      state.upgrades.menuUnlock = 0; buildMenuGrid(); const preview = document.querySelector(".menuNext").dataset.cost;
      state.regionId = "busan"; const busan = Array.from({ length: 3 }, (_, level) => upgradeCost("menuUnlock", level));
      return { quote, short, second, third, busan, preview };
    });
    assert.deepEqual(r.quote, [300000, 2000000, 100000000, 500000000, 2000000000, 8000000000, 32000000000, 128000000000]);
    assert.deepEqual([r.short, r.second, r.third], [[299999, 0], [2000000, 1], [0, 2]]);
    assert.equal(r.preview, "300000");
    assert.deepEqual(r.busan, [50000000, 250000000, 500000000]);
  }));

test("arrivals double only below three waiting customers with up to three Changnyeong menus; rates and exchange quote are untouched", async () =>
  game(fixture(), async p => {
    const r = await p.evaluate(() => {
      const add = (waiting, leaving = 0) => { state.customers = [...Array(waiting).fill("waiting"), ...Array(leaving).fill("leaving")].map((s, i) => ({ id: "t" + i, menuId: "fried", state: s, x: 0, y: 0, tx: 0, ty: 0, patience: 99 })); };
      const at = (menus, region, waiting, leaving) => { state.upgrades.menuUnlock = menus - 1; state.regionId = region; add(waiting, leaving); return earlyArrivalMul(); };
      const mul = [at(1, "changnyeong", 0), at(3, "changnyeong", 2, 5), at(1, "changnyeong", 3), at(4, "changnyeong", 0), at(1, "busan", 0)];
      state.regionId = "changnyeong"; state.upgrades.menuUnlock = 0; add(0);
      const rates = computeRates().ordersPerMin;
      state._spawnAcc = 0; for (let i = 0; i < 40; i++) spawnLoop(0.1); // 4초: 분당 15 × 2 = 2명
      const spawned = state.customers.length, sent = [CouponPolicy.quote(), CouponPolicy.quote()].map(q => String(q.price));
      const before = String(CouponPolicy.minuteIncome()); state.customers = []; const after = String(CouponPolicy.minuteIncome());
      return { mul, rates, spawned, sameQuote: sent[0] === sent[1] && before === after };
    });
    assert.deepEqual(r, { mul: [2, 2, 1, 1, 1], rates: 15, spawned: 2, sameQuote: true });
  }));

async function usage(p, { status = 200 } = {}) {
  const sent = []; let code = status;
  await p.route("https://gateway.umami.is/**", route => {
    if (route.request().method() === "POST") sent.push(JSON.parse(route.request().postData()));
    return code ? route.fulfill({ status: code, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" }, body: "{}" }) : route.abort();
  });
  return { sent, setStatus: next => { code = next; }, async on() {
    await p.evaluate(() => { USAGE_STATS.websiteId = "00000000-0000-4000-8000-000000000000"; UsageStats.countedHost = () => true; UsageStats.renderSetting(); });
  }, async run(code) { await p.evaluate(code); await p.waitForFunction(() => UsageStats.sending.size === 0, null, { polling: 50 }); } };
}
const names = sent => sent.map(e => e.payload.name || "방문").sort();
const go = days => `window.testNow += ${days * DAY}; UsageStats.visit()`;

test("usage statistics ship switched off: no request, no device mark, no settings row", async () => game(null, async p => {
  const u = await usage(p);
  assert.equal(await p.evaluate(() => USAGE_STATS.websiteId), "");
  await p.evaluate(() => { UsageStats.countedHost = () => true; }); // 주소가 아니라 빈 ID가 막는지 확인한다.
  await p.locator("#saveName").tap(); await p.locator("#couponChip").tap();
  await u.run(() => UsageStats.visit());
  assert.deepEqual(u.sent, []); await p.reload(); await p.waitForFunction(() => typeof UsageStats !== "undefined", null, { polling: 100 });
  assert.equal(await p.evaluate(() => localStorage.getItem(UsageStats.key)), null);
  assert.equal(await p.evaluate(() => document.getElementById("usageStatsSetting").hidden), true);
  assert.deepEqual(await p.evaluate(() => [["https:", "jungtrainer.github.io"], ["http:", "127.0.0.1"], ["https:", "localhost"]].map(([protocol, hostname]) => UsageStats.countedHost({ protocol, hostname }))), [true, false, false]);
}));

test("new customer counts once, one visit and one coupon view a day, one return within 1-7 days", async () => game(null, async p => {
  const u = await usage(p); await u.on();
  const before = await p.evaluate(() => JSON.stringify(state.couponLedger));
  await u.run(() => UsageStats.visit()); await u.run(() => UsageStats.visit());
  assert.deepEqual(names(u.sent), ["방문", "신규 손님"]);
  await p.locator("#saveName").tap();
  for (let i = 0; i < 2; i++) { await p.locator("#couponChip").tap(); await p.keyboard.press("Escape"); }
  await u.run(() => {}); assert.deepEqual(names(u.sent), ["방문", "신규 손님", "쿠폰함 열기"]);
  u.sent.length = 0; await u.run(go(3)); assert.deepEqual(names(u.sent), ["7일 안 재방문", "방문"]);
  u.sent.length = 0; await u.run(go(1)); assert.deepEqual(names(u.sent), ["방문"]);
  // 보내는 값과 저장 분리
  for (const e of u.sent) assert.deepEqual(Object.keys(e.payload).sort(), ["hostname", "url", "website"]);
  assert.equal(await p.evaluate(() => /usage|통계/i.test(exportSaveData())), false);
  assert.equal(JSON.parse(before).welcomeEligible, true);
}));

test("late returns and customers who started earlier never enter the 7-day figure", async () => {
  await game(null, async p => { const u = await usage(p); await u.on(); await u.run(() => UsageStats.visit()); u.sent.length = 0;
    await u.run(go(8)); assert.deepEqual(names(u.sent), ["방문"]); });
  await game(fixture(), async p => { const u = await usage(p); await u.on(); await u.run(() => UsageStats.visit()); await u.run(go(2));
    assert.deepEqual(names(u.sent), ["방문", "방문"]); });
});

test("failed sends retry later, serving still works, and opting out stops every send", async () => game(null, async p => {
  const u = await usage(p, { status: 0 }); await u.on();
  await u.run(() => UsageStats.visit()); assert.equal(await p.evaluate(() => !!UsageStats.read().visitDay), false);
  await p.locator("#saveName").tap();
  assert.equal(await p.evaluate(() => { spawnCustomer(); const c = state.customers[0]; state.selectedCustomerId = c.id; serveByMenu(c.menuId); return state.money > 0 && save(true); }), true);
  u.setStatus(200); u.sent.length = 0;
  await u.run(() => UsageStats.visit()); assert.deepEqual(names(u.sent), ["방문", "신규 손님"]);
  await p.locator("#openSettings").tap();
  await p.locator("#toggleUsageStats").tap(); assert.equal(await p.locator("#toggleUsageStats").textContent(), "OFF");
  u.sent.length = 0; await u.run(go(1)); await u.run(() => UsageStats.couponOpened()); assert.deepEqual(u.sent, []);
}));

test("closing before the reply never counts the same device twice", async () => game(null, async p => {
  const u = await usage(p); await u.on();
  await p.evaluate(() => { window.fetchCalls = 0; window.fetch = () => { fetchCalls++; return new Promise(() => {}); }; UsageStats.visit(); });
  assert.equal(await p.evaluate(() => fetchCalls), 2);
  await p.evaluate(() => { UsageStats.sending.clear(); UsageStats.visit(); }); // 다시 연 창에는 진행 중인 전송이 없다.
  assert.equal(await p.evaluate(() => fetchCalls), 2);
}));

test("unwritable storage sends nothing for visits, returns and coupon opens, and OFF still holds", async () => game(null, async p => {
  const u = await usage(p); await u.on();
  await u.run(() => UsageStats.visit()); u.sent.length = 0;
  await p.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === UsageStats.key) throw Error("quota"); return set.call(this, k, v); }; });
  for (let i = 0; i < 3; i++) await u.run(go(i ? 0 : 1));
  await u.run(() => UsageStats.couponOpened()); assert.deepEqual(u.sent, []);
  await p.locator("#saveName").tap(); await p.locator("#openSettings").tap(); await p.locator("#toggleUsageStats").tap();
  assert.equal(await p.locator("#toggleUsageStats").textContent(), "OFF");
}));

test("a statistics error cannot stop the game or the coupon box", async () => game(null, async p => {
  const u = await usage(p); await u.on(); await p.locator("#saveName").tap();
  await p.evaluate(() => { UsageStats.renderSetting = UsageStats.visit = () => { throw Error("synthetic"); }; UsageStats.start(); });
  await p.locator("#couponChip").tap();
  assert.equal(await p.evaluate(() => panels.shr.classList.contains("on") && document.getElementById("couponStampGrid").children.length === 30 && SessionOwner.canMutate()), true);
}));

test("an app left open past midnight counts the new day's visit with the coupon view", async () => game(null, async p => {
  const u = await usage(p); await u.on(); await u.run(() => UsageStats.visit()); u.sent.length = 0;
  await u.run("window.testNow += 86400000; UsageStats.couponOpened()");
  assert.deepEqual(names(u.sent), ["7일 안 재방문", "방문", "쿠폰함 열기"]);
}));

test("damaged or backup-only saves never count as a new game", async () => {
  const raw = JSON.stringify(fixture());
  for (const rawSeed of [{ "": "{broken" }, { "": null, "_backup": raw }])
    await game(null, async p => assert.notEqual(await p.evaluate(() => state.campaign.mode), "easy"), { rawSeed });
});

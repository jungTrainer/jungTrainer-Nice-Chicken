// 2026-12-25 실물 쿠폰 종료. 실제 배포 설정(COUPON_POLICY.retired) 그대로 확인한다.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { harness, NOW } = require("./helpers/game.cjs");
const { game, fixture } = harness();
const DAY = 86400000;
const holder = () => {
  const f = fixture({ version: 11, coupons: { veg: 4, drink: 2 }, benefitsLog: [{ at: "x", type: "drink", qty: 1, source: "weekly", note: "" }] });
  f.couponLedger = {
    version: 1, installedAt: NOW - 9 * DAY, dailyFrom: NOW - 8 * DAY, weeklyFrom: NOW - 8 * DAY, welcomeEligible: false, welcomeCompletedAt: NOW - 9 * DAY, stamps: 30,
    lots: [{ id: "11111111-1111-4111-8111-111111111111", type: "drink", source: "welcome", issuedAt: NOW - 2 * DAY, usableAt: NOW - DAY, expiresAt: NOW + 28 * DAY, usedAt: 0 }],
    claims: { daily: {}, weekly: {}, exchange: {}, visit: {} }, issuedMonths: {}, usedDays: {},
  };
  f.missions.dailyRewardPolicy = f.missions.weeklyRewardPolicy = 2;
  return f;
};
const benefits = (p) => p.evaluate(() => structuredClone({ coupons: state.coupons, ledger: state.couponLedger, log: state.benefitsLog, cert: state.cert, visit: state.serviceVisit }));

test("쿠폰·스탬프·교환·인증서·PIN 화면과 글이 손님에게 하나도 보이지 않는다", async () =>
  game(fixture(), async (p) => {
    const words = /쿠폰|스탬프|인증서|교환상점|웰컴|직원에게 보여|무\/양배추/;
    const visible = () => p.evaluate(() => document.body.innerText);
    assert.doesNotMatch(await visible(), words);
    for (const key of ["upg", "res", "mis"]) {
      await p.locator(`[data-panel="${key}"]`).tap();
      assert.doesNotMatch(await visible(), words, key);
      await p.keyboard.press("Escape");
    }
    assert.equal(await p.locator('[data-panel="shr"]').isVisible(), false);
    assert.equal(await p.locator("nav .navBtn:visible").count(), 3);
    await p.locator("#openSettings").tap();
    assert.doesNotMatch(await visible(), words);
    await p.locator("#openGameGuide").tap();
    assert.doesNotMatch(await visible(), words);
    for (const id of ["openCoupons", "openExchange", "couponChip"]) assert.equal(await p.locator("#" + id).isVisible(), false, id);
  }));

test("기존 쿠폰을 가진 손님에게 종료를 한 번만 알리고 기록은 그대로 둔다", async () =>
  game(holder(), async (p) => {
    const before = await benefits(p);
    await p.evaluate(() => updateUI());
    assert.match(await p.locator("#couponNotice").innerText(), /쿠폰 서비스를 마쳤어요/);
    assert.equal(await p.locator("#couponNoticeOpen").isVisible(), false);
    await p.locator("#couponNoticeClose").tap();
    await p.evaluate(() => { updateUI(); save(true); });
    assert.equal(await p.locator("#couponNotice").isVisible(), false);
    await p.reload();
    await p.waitForFunction(() => SessionOwner.mode !== "starting");
    await p.evaluate(() => { document.getElementById("splashScreen")?.remove(); updateUI(); });
    assert.equal(await p.locator("#couponNotice").isVisible(), false);
    assert.deepEqual(await benefits(p), before);
  }, { live: true }));

test("쿠폰이 없던 손님에게는 종료 안내를 띄우지 않는다", async () =>
  game(fixture(), async (p) => {
    await p.evaluate(() => { state.coupons = { veg: 0, drink: 0 }; updateUI(); });
    assert.equal(await p.locator("#couponNotice").isVisible(), false);
  }));

test("발급·사용·교환·방문·인증서 함수를 직접 불러도 아무것도 바뀌지 않는다", async () =>
  game(holder(), async (p) => {
    const before = await benefits(p), money = await p.evaluate(() => { state.money = 10 ** 12; return String(state.money); });
    await p.evaluate(async () => {
      state.missions.weeklyCompletedAt = Date.now();
      document.getElementById("serviceTable").value = "3번";
      await useCoupon("drink"); await useCoupon("veg"); await useCoupon("drink", { certificate: true });
      await BenefitService.startVisit(); generateWeeklyCertificate(); CouponPolicy.exchange("50000000");
      CouponPolicy.maybeSettle(true); CouponPolicy.settle(); CouponPolicy.dailyReward(); CouponPolicy.weeklyReward(Date.now()); CouponPolicy.addStamps(5, "x"); CouponPolicy.issue("drink", "x");
    });
    assert.deepEqual(await benefits(p), before);
    assert.equal(await p.evaluate(() => String(state.money)), money);
    assert.equal(await p.locator("#modalPin").isVisible(), false);
  }));

test("일간·주간 미션을 채우면 수익 2배 시간이 한 번씩 늘고 쿠폰은 늘지 않는다", async () =>
  game(holder(), async (p) => {
    const before = await benefits(p);
    const r = await p.evaluate(() => {
      const left = () => Math.round((state.buffEndTime - Date.now()) / 60000), out = [];
      state.buffEndTime = 0;
      state.missions.dailyList.forEach((g) => { g.done = true; g.current = g.target; });
      updateMissionsOnlineOnly(); out.push(left());
      updateMissionsOnlineOnly(); out.push(left());
      state.missions.weeklyList.forEach((g) => { g.done = true; g.current = g.target; });
      updateMissionsOnlineOnly(); out.push(left());
      updateMissionsOnlineOnly(); out.push(left());
      return out;
    });
    assert.deepEqual(r, [30, 30, 150, 150]);
    const after = await benefits(p);
    assert.deepEqual([after.coupons, after.ledger, after.log], [before.coupons, before.ledger, before.log]);
    await p.reload(); await p.evaluate(() => SessionOwner.ready);
    assert.equal(await p.evaluate(() => { updateMissionsOnlineOnly(); return Math.round((state.buffEndTime - Date.now()) / 60000); }), 150);
  }));

test("저장에 실패하면 미션 보상도 되돌리고 다음에 한 번만 준다", async () =>
  game(holder(), async (p) => {
    const r = await p.evaluate(() => {
      state.buffEndTime = 0; save(true);
      state.missions.dailyList.forEach((g) => { g.done = true; g.current = g.target; });
      window.recoveryFailure.primary = true; updateMissionsOnlineOnly(); const failed = [state.buffEndTime, state.missions.dailyCompletedToday];
      window.recoveryFailure.primary = false; updateMissionsOnlineOnly(); updateMissionsOnlineOnly();
      return { failed, left: Math.round((state.buffEndTime - Date.now()) / 60000), done: state.missions.dailyCompletedToday };
    });
    assert.deepEqual(r, { failed: [0, false], left: 30, done: true });
  }, { storageFailure: {} }));

test("처음 온 손님은 이름을 정하고 바로 시작하며 음료를 약속받지 않는다", async () =>
  game(null, async (p) => {
    assert.doesNotMatch(await p.locator("#modalProfile").innerText(), /음료|쿠폰/);
    await p.locator("#saveName").tap();
    const l = await p.evaluate(() => ({ lots: state.couponLedger.lots.length, stamps: state.couponLedger.stamps, eligible: state.couponLedger.welcomeEligible, open: document.getElementById("modalProfile").classList.contains("on") }));
    assert.deepEqual(l, { lots: 0, stamps: 0, eligible: false, open: false });
  }));

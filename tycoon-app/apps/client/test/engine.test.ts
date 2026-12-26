import { describe, expect, it } from "vitest";
import { BALANCE as B, MENUS, REGIONS, STAFF, type MenuId } from "../src/core/content.ts";
import { CARDS, FUN as F, GUESTS, RIVALS } from "../src/core/content-fun.ts";
import { COOK, FRY, INGREDIENTS, PANTRY, RIDE, ROADS, SAUCES, sauceText, type IngId } from "../src/core/content-play.ts";
import * as E from "../src/core/engine.ts";
import { newRide, rideStars, rideStep, steer } from "../src/core/ride.ts";
import { fmtWon, geometric, ratio } from "../src/core/money.ts";
import { deserialize, newState, newVats, serialize, type GameState } from "../src/core/state.ts";

const T0 = Date.UTC(2026, 0, 1);
const fresh = () => newState(T0, 1);
const rich = (f: (s: GameState) => void = () => {}) => { const s = fresh(); s.money = 10n ** 30n; f(s); return s; };

/** i번째 튀김기를 익은 정도 p로 만든다. */
const cook = (s: GameState, i: number, p: number, menu: MenuId = "fried") => { s.taps = Math.max(s.taps, 5); s.vats[i] = { menu, p, wait: 0 }; };
const got = (r: E.ScoopResult | null) => { if (!r?.ok) throw new Error("건지지 못함"); return r; };

describe("돈", () => {
  it("큰 단위로 줄여 쓰되 올림하지 않는다", () => {
    expect(fmtWon(1_500n)).toBe("1,500원");
    expect(fmtWon(9_999n)).toBe("9,999원");
    expect(fmtWon(300_000n)).toBe("30만원");
    expect(fmtWon(129_999_999n)).toBe("1.29억원");
    expect(fmtWon(99_999_999n)).toBe("9,999만원");
    expect(fmtWon(10n ** 48n)).toBe("1극원");
    expect(fmtWon(0n)).toBe("0원");
    expect(fmtWon(10n ** 60n)).toMatch(/극원$/);
  });
  it("비율과 거듭제곱은 아주 큰 수에서도 안전하다", () => {
    expect(ratio(5n * 10n ** 40n, 10n ** 41n)).toBe(0.5);
    expect(ratio(1n, 0n)).toBe(1);
    expect(geometric(1000n, 1230, 2)).toBe(1512n);
  });
});

describe("튀김 타이밍", () => {
  it("바삭할 때 건지면 두 배, 늦으면 0.7배, 일찍 건지면 반값에 콤보도 반이다", () => {
    const s = fresh(); s.guestAt = Infinity;
    const at = (p: number) => { cook(s, 0, p); s.combo = 0; const r = got(E.scoop(s, 0, T0)); return [r.quality, r.won]; };
    expect(at(0.8)).toEqual(["early", 3_750n]); expect(at(1)).toEqual(["crisp", 15_000n]); expect(at(1.3)).toEqual(["late", 5_250n]);
    s.combo = 9; cook(s, 0, 0.75); expect(got(E.scoop(s, 0, T0)).combo).toBe(4);
    expect(s.taps).toBe(9); expect(s.crisps).toBe(1);
  });
  it("막 건지는 것보다 때를 맞추는 쪽이 같은 손놀림에서 절반 넘게 더 번다", () => {
    for (const regions of [1, 5]) { const run = (aim: number) => { const s = rich((x) => { x.money = 0n; x.taps = 9; x.regions = regions; for (const m of MENUS) if (m.region < regions) x.menus[m.id] = 1; quiet(x); }); play(s, T0, 300_000, 450, { aim }); return Number(s.money); }; expect(run(1) / run(FRY.ripe), `지점 ${regions}`).toBeGreaterThan(1.5); }
  });
  it("목록을 계속 눌러 불을 줄이면 익지도 않으므로 이득이 없다", () => {
    const s = fresh(); s.taps = 9; s.actAt = T0; quiet(s); cook(s, 0, 0.9); s.combo = 5; s.comboAt = T0;
    for (let t = 50; t < 9_000; t += 50) { if (t % 2_000 === 0 || t === 50) E.simmer(s, T0 + t); E.tick(s, 50, T0 + t); }
    expect(s.vats[0]!.p).toBeLessThan(0.95); expect(s.combo).toBe(5); E.tap(s, T0 + 9_000); const p = s.vats[0]!.p; E.tick(s, 100, T0 + 9_100); expect(s.vats[0]!.p).toBeGreaterThan(p);
    s.feverUntil = T0 + 20_000; E.simmer(s, T0 + 9_100); const q = s.vats[0]!.p; E.tick(s, 100, T0 + 9_200); expect(s.vats[0]!.p).toBeGreaterThan(q); // 피버를 헛되이 흘려보내지 않는다
  });
  it("목록만 보고 있어도 새 닭은 들어와 거의 익을 때까지 익는다", () => { const s = fresh(); for (let t = 50; t < 8_000; t += 50) { if (t % 2_000 === 0) E.simmer(s, T0 + t); E.tick(s, 50, T0 + t); if (t === 2_000) E.simmer(s, T0 + t); } expect(s.vats[0]!.p).toBeGreaterThanOrEqual(FRY.ripe); s.taps = 9; s.vats[0]!.p = 0.2; s.actAt = T0 + 8_000; for (let t = 8_000; t < 16_000; t += 50) { if (t % 2_000 === 0) E.simmer(s, T0 + t); E.tick(s, 50, T0 + t); } expect(s.vats[0]!.p).toBe(FRY.ripe); });
  it("가장 오래 익는 메뉴도 손을 쉬는 것으로 치기 전에 탄다", () => { expect(Math.max(...Object.values(COOK)) * FRY.burn).toBeLessThan(FRY.idleMs); expect(FRY.helpMs).toBeGreaterThan(FRY.idleMs); 
  });
  it("덜 익은 것은 건지지 않고 그대로 둔다", () => {
    const s = fresh(); cook(s, 0, 0.5);
    expect(E.scoop(s, 0, T0)).toEqual({ ok: false, why: "raw" }); expect(s.vats[0]!.p).toBe(0.5); expect(s.money).toBe(0n);
    s.vats[0]!.wait = 100; expect(E.scoop(s, 0, T0)).toEqual({ ok: false, why: "empty" });
    expect(E.scoop(s, 7, T0)).toBeNull();
  });
  it("후라이드는 3.4초에 바삭해지고, 내버려 두면 타서 콤보가 끊긴다", () => {
    const s = fresh(); s.taps = 9; s.guestAt = s.sparkAt = s.henAt = Infinity; s.combo = 7; let burnt = 0;
    cook(s, 0, 0);
    for (let t = 10; t <= 5_300; t += 10) { s.actAt = s.comboAt = T0 + t; for (const e of E.tick(s, 10, T0 + t).events) if (e.type === "burnt" && e.vat === 0) burnt = t; if (t === 3_400) expect(s.vats[0]!.p).toBeCloseTo(1, 2); }
    expect(burnt).toBeGreaterThan(5_000); expect(burnt).toBeLessThanOrEqual(5_110); expect(s.combo).toBe(0); expect(s.burns).toBeGreaterThan(0); expect(s.money).toBe(0n);
  });
  it("오래 익는 메뉴일수록 많이 벌어 시간당 값이 같다", () => {
    const s = rich((x) => { for (const m of MENUS) x.menus[m.id] = 1; });
    for (const m of MENUS) expect(Number(E.batchValue(s, m.id, T0)) / COOK[m.id]).toBeCloseTo(Number(E.batchValue(s, "fried", T0)) / COOK.fried, 0);
  });
  it("누르면 돈 대신 불이 세져 빨리 익는다", () => {
    const s = fresh(); s.taps = 9; const slow = E.cookSpeed(s, T0);
    for (let i = 0; i < 10; i++) expect(E.tap(s, T0)!.won).toBe(0n);
    expect(s.heat).toBe(1); expect(E.cookSpeed(s, T0)).toBeCloseTo(slow * (1 + FRY.heatSpeed)); expect(s.money).toBe(0n); expect(s.taps).toBe(9);
  });
  it("처음 하는 손님은 한 칸부터 시작하고, 그동안은 타지 않는다", () => {
    const s = fresh(); expect(E.vatsOpen(s)).toBe(1);
    for (let t = 16; t < 20_000; t += 16) E.tick(s, 16, T0 + t);
    expect(s.burns).toBe(0); expect(s.vats[0]!.p).toBe(1); expect(got(E.scoop(s, 0, T0 + 20_000)).quality).toBe("crisp");
    s.taps = 2; expect(E.vatsOpen(s)).toBe(2); s.taps = 5; expect(E.vatsOpen(s)).toBe(3);
  });
  it("물건을 고르면 멈추고, 손을 오래 쉬면 바삭한 채로 기다린다", () => {
    const s = rich((x) => { x.taps = 9; x.actAt = T0; }); s.guestAt = Infinity; s.combo = 9; s.comboAt = T0; cook(s, 0, 0.9);
    E.simmer(s, T0); for (let t = 50; t <= FRY.simmerMs - 100; t += 50) E.tick(s, 50, T0 + t);
    expect(s.vats[0]!.p).toBe(0.9); expect(s.combo).toBe(9);
    const idle = fresh(); idle.taps = 9; idle.actAt = 0; cook(idle, 0, 0.9); for (let t = 50; t < 30_000; t += 50) E.tick(idle, 50, T0 + t); expect(idle.vats[0]!.p).toBe(1); expect(idle.burns).toBe(0);
  });
  it("창을 읽는 동안(paused)에는 익지 않는다", () => { const s = fresh(); s.actAt = T0; cook(s, 0, 0.9); for (let t = 100; t < 9_000; t += 100) E.tick(s, 100, T0 + t, true); expect(s.vats[0]!.p).toBe(0.9); });
  it("가족이 있으면 타기 직전에 한 번씩 건져 주고, 자리를 비우면 돈을 두 번 세지 않는다", () => {
    const s = rich((x) => { x.menus.yang = 1; x.staff.neighbor = 1; x.taps = 9; x.actAt = T0; }); quiet(s); cook(s, 0, 1.49); cook(s, 1, 1.49); s.combo = 5; s.comboAt = T0;
    const ev = E.tick(s, 100, T0 + 100).events;
    expect(ev.filter((e) => e.type === "rescued")).toHaveLength(1); expect(ev.filter((e) => e.type === "burnt")).toHaveLength(1);
    const a = rich((x) => { x.menus.yang = 1; x.staff.neighbor = 1; x.taps = 9; }); quiet(a); const m = a.money; let helped = 0;
    for (let t = 50; t <= 90_000; t += 50) helped += E.tick(a, 50, T0 + t).events.filter((e) => e.type === "helped").length;
    expect(helped).toBeGreaterThan(5); expect(a.money - m).toBe(E.autoPerSec(a) * 90n);
  });
  it("바삭하게 이으면 콤보 배율이 오르고, 늦게 건지면 그대로다", () => {
    const s = fresh(); s.guestAt = Infinity; let last = 0n;
    for (let i = 0; i < 5; i++) { s.tapBudget = 5; cook(s, 0, 1); last = got(E.scoop(s, 0, T0 + i * 900)).won; }
    expect(last).toBe(18_000n); cook(s, 0, 1.3); expect(got(E.scoop(s, 0, T0 + 5000)).combo).toBe(5);
  });
  it("1초에 20번보다 빠른 입력은 받지 않는다", () => {
    const s = fresh(); let ok = 0;
    for (let ms = 0; ms < 5000; ms += 10) { E.tick(s, 10, T0 + ms); if (E.tap(s, T0 + ms)) ok++; }
    expect(ok).toBeLessThanOrEqual(20 * 5 + 20); expect(ok).toBeGreaterThan(95);
  });
  it("대박 주문은 다음에 건지는 한 번만 100배다", () => {
    const s = rich((x) => { x.regions = 2; }); s.guestAt = Infinity;
    const one = (t: number) => { cook(s, 0, 0.8); return got(E.scoop(s, 0, t)).won; }, base = one(T0);
    expect(E.armJackpot(s, T0)).toBe(true); expect(one(T0)).toBe(base * 100n); expect(one(T0 + 10)).toBe(base);
    expect(E.armJackpot(s, T0 + 1000)).toBe(false); expect(E.armJackpot(s, T0 + B.jackpot.cooldownMs)).toBe(true);
  });
  it("주문 폭주는 화면 주사율과 상관없이 300번을 튀긴다", () => {
    for (const dt of [16, 33, 100, 250]) {
      const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
      E.startRush(s, T0);
      let n = 0;
      for (let ms = dt; ms <= 32_000; ms += dt) n += E.tick(s, dt, T0 + ms).rushTaps;
      expect(n, `dt ${dt}`).toBe(300);
    }
  });
});

describe("사기", () => {
  it("돈이 모자라면 아무것도 바뀌지 않는다", () => {
    const s = fresh();
    s.money = 299_999n;
    const before = serialize(s);
    expect(E.buy(s, { kind: "menu", id: "yang" })).toBeNull();
    expect(serialize(s)).toBe(before);
    s.money = 300_000n;
    expect(E.buy(s, { kind: "menu", id: "yang" })).toEqual([{ type: "menu_open", id: "yang" }]);
    expect(s.money).toBe(0n);
  });
  it("두 번째 메뉴는 정해 둔 30만원이다", () => expect(E.menuCost("yang", 0)).toBe(300_000n));
  it("앞 메뉴와 지점을 열어야 다음이 열린다", () => {
    const s = rich();
    expect(E.buy(s, { kind: "menu", id: "soy_hot" })).toBeNull();
    E.buy(s, { kind: "menu", id: "yang" }); E.buy(s, { kind: "menu", id: "soy_hot" });
    expect(E.buy(s, { kind: "menu", id: "boneless_feet" })).toBeNull();
    s.regions = 2;
    expect(E.buy(s, { kind: "menu", id: "boneless_feet" })).not.toBeNull();
  });
  it("여러 개 사기는 하나씩 산 것과 값이 같고, 최대 사기는 가진 돈을 넘지 않는다", () => {
    const a = rich(), b = rich();
    E.buy(a, { kind: "menu", id: "fried" }, 10);
    for (let i = 0; i < 10; i++) E.buy(b, { kind: "menu", id: "fried" }, 1);
    expect(a.money).toBe(b.money);
    const c = fresh(); c.money = 1_000_000n;
    const q = E.quote(c, { kind: "menu", id: "fried" }, 0);
    expect(q.cost <= c.money).toBe(true);
    expect(q.cost + E.menuCost("fried", 1 + q.count) > c.money).toBe(true);
  });
  it("최고 레벨에서는 더 살 수 없다", () => {
    const s = rich((x) => { x.menus.fried = B.maxLevel; });
    expect(E.quote(s, { kind: "menu", id: "fried" }, 0)).toEqual({ count: 0, cost: 0n });
    expect(E.buy(s, { kind: "menu", id: "fried" }, 10)).toBeNull();
  });
  it("모든 메뉴와 가족은 레벨이 오르면 수익이 반드시 늘어난다", () => {
    for (const m of MENUS) for (let l = 1; l < B.maxLevel; l++) expect(E.menuPiece(m.id, l + 1) > E.menuPiece(m.id, l)).toBe(true);
    for (const m of STAFF) for (let l = 0; l < B.maxLevel; l++) expect(E.staffRate(m.id, l + 1) > E.staffRate(m.id, l)).toBe(true);
  });
  it("가족은 10레벨에 이야기, 20레벨에 특기를 연다", () => {
    const s = rich((x) => { x.menus.yang = 1; });
    expect(E.buy(s, { kind: "staff", id: "neighbor" }, 1)).toContainEqual({ type: "staff_join", id: "neighbor" });
    expect(E.buy(s, { kind: "staff", id: "neighbor" }, 9)).toContainEqual({ type: "staff_story", id: "neighbor" });
    const before = E.tapValue(s, T0);
    const ev = E.buy(s, { kind: "staff", id: "neighbor" }, 10);
    expect(ev).toContainEqual({ type: "staff_perk", id: "neighbor" });
    expect(E.tapValue(s, T0) > (before * 13n) / 10n - 1n).toBe(true);
  });
});

describe("시간", () => {
  const staffed = () => rich((x) => { x.menus.yang = 1; x.staff.neighbor = 3; });
  it("자동 수익은 프레임을 어떻게 나눠도 같다", () => {
    const run = (dt: number) => { const s = staffed(); const m = s.money; for (let t = dt; t <= 60_000; t += dt) E.tick(s, dt, T0 + t); return s.money - m; };
    expect(run(10)).toBe(run(1000));
    expect(run(10)).toBe(E.autoPerSec(staffed()) * 60n);
  });
  it("오래 멈춘 화면을 한 번에 몰아 계산하지 않는다", () => {
    const s = staffed(), m = s.money;
    E.tick(s, 3_600_000, T0 + 3_600_000);
    expect(s.money - m).toBe(E.autoPerSec(staffed()));
  });
  it("쉬는 수익은 절반이고 8시간에서 멈춘다", () => {
    const s = staffed(), rate = E.autoPerSec(s);
    expect(E.offline(s, T0 + 30_000)).toBeNull();
    expect(E.offline(s, T0 + 3_600_000)!.won).toBe((rate * 3600n) / 2n);
    const long = E.offline(s, T0 + 100 * 3_600_000)!;
    expect(long.won).toBe((rate * 3600n * 8n) / 2n);
    expect(long.capped).toBe(true);
    const before = s.money;
    E.claimOffline(s, long, T0 + 100 * 3_600_000);
    expect(s.money).toBe(before + long.won);
    expect(E.offline(s, T0 + 100 * 3_600_000)).toBeNull();
  });
  it("시계를 되돌려도 쉬는 수익이 생기지 않는다", () => {
    const s = staffed();
    expect(E.offline(s, T0 - 86_400_000)).toBeNull();
    s.lastSeen = T0 + 999_999_999;
    expect(deserialize(serialize(s), T0)!.lastSeen).toBe(T0);
  });
  it("연구는 정해진 시간이 지나야 끝난다", () => {
    const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
    expect(E.startResearch(s, "crispy", T0)).toBe(true);
    expect(E.startResearch(s, "training", T0)).toBe(false);
    E.tick(s, 100, T0 + 119_999);
    expect(s.research.crispy).toBe(0);
    expect(E.tick(s, 100, T0 + 120_000).events).toContainEqual({ type: "research_done", id: "crispy" });
    expect(s.research.crispy).toBe(1);
  });
  it("한국 시간 0시에 하루 기록이 새로 시작된다", () => {
    const s = fresh();
    E.tick(s, 16, Date.UTC(2026, 0, 1, 14, 59)); cook(s, 0, 1); s.taps = 0; E.scoop(s, 0, T0);
    expect(s.daily).toMatchObject({ day: "2026-01-01", taps: 1 });
    E.tick(s, 16, Date.UTC(2026, 0, 1, 15, 0));
    expect(s.daily).toMatchObject({ day: "2026-01-02", taps: 0 });
  });
});

describe("단체 주문", () => {
  const ready = () => rich((x) => { x.menus.yang = 1; });
  it("모두 맞히면 두 배 마무리 보상을 준다", () => {
    const s = ready();
    E.startGroup(s, T0, "normal");
    const unit = E.groupUnit(s, T0), before = s.money;
    let end: E.GameEvent[] = [];
    for (const w of [...s.group!.wants]) end = E.serveGroup(s, w, T0 + 100)!.events;
    expect(end[0]).toMatchObject({ type: "group_end", perfect: true, cleared: true });
    expect(s.money - before).toBe(unit * BigInt(5 * B.group.eachMult + 2 * B.group.clearMult));
    expect(s.daily.group).toBe(1);
    expect(s.groupAt).toBeGreaterThanOrEqual(s.playMs + B.group.minMs);
  });
  it("틀리면 시간이 줄고, 시간이 끝나면 마무리 보상이 없다", () => {
    const s = ready();
    E.startGroup(s, T0, "normal");
    const wrong = s.group!.wants[0] === "fried" ? "yang" : "fried";
    expect(E.serveGroup(s, wrong, T0 + 10)!.correct).toBe(false);
    expect(s.group!.endsAt).toBe(T0 + B.group.kinds.normal.timeMs - 1500);
    expect(E.tick(s, 16, T0 + B.group.kinds.normal.timeMs).events).toContainEqual({ type: "group_end", reward: 0n, perfect: false, cleared: false });
    expect(s.groupsDone).toBe(0);
  });
  it("메뉴가 하나뿐이면 오지 않고, 한 메뉴만 다섯 번 시키지 않는다", () => {
    expect(E.startGroup(fresh(), T0)).toBe(false);
    for (let seed = 1; seed < 400; seed++) { const s = newState(T0, seed); s.menus.yang = 1; E.startGroup(s, T0); expect(new Set(s.group!.wants).size).toBeGreaterThan(1); }
  });
});

describe("지점과 물려주기", () => {
  it("이야기를 마치고 라이벌을 이기고 돈이 있어야 다음 지점을 연다", () => {
    const s = rich();
    expect(E.openRegion(s)).toBe(false);
    s.regionEarned = REGIONS[0].goal;
    expect(E.tick(s, 16, T0 + 16).events).toContainEqual({ type: "story_done", region: 0 });
    expect(E.openRegion(s)).toBe(false); // 라이벌을 아직 못 이겼다
    s.rivals = 1;
    const before = E.pieceValue(s);
    expect(E.openRegion(s)).toBe(true);
    expect(E.pieceValue(s)).toBe(before * 4n);
    expect(s.regionEarned).toBe(0n);
    expect(E.openRegion(s)).toBe(false);
  });
  it("화성 이야기까지 마치면 물려주고, 2회차는 3배로 번다", () => {
    const s = rich((x) => { x.regions = 6; x.stories = 5; x.research.crispy = 4; x.equip.outfit = "outfit_hanbok"; });
    expect(E.handDown(s, T0)).toBeNull();
    s.stories = 6;
    expect(E.handDown(s, T0)).toBeNull();
    s.rivals = 6;
    const n = E.handDown(s, T0 + 5)!;
    expect(n).toMatchObject({ money: 0n, regions: 1, stories: 0, legacy: 1 });
    expect(n.research.crispy).toBe(4);
    expect(n.equip.outfit).toBe("outfit_hanbok");
    expect(E.pieceValue(n)).toBe(4_500n);
  });
});

describe("황금알 아이템", () => {
  it("같은 사용 번호는 한 번만 적용된다", () => {
    const s = rich((x) => { x.menus.yang = 1; x.staff.neighbor = 5; });
    const first = E.applyItem(s, "time_fridge", "k1", T0);
    expect(first.won).toBe(E.autoPerSec(s) * 7200n);
    expect(E.applyItem(s, "time_fridge", "k1", T0).won).toBe(0n);
    expect(E.applyItem(deserialize(serialize(s), T0)!, "time_fridge", "k1", T0).won).toBe(0n);
  });
  it("황금 뒤집개는 겹쳐 쓰면 시간이 늘어난다", () => {
    const s = fresh();
    E.applyItem(s, "golden_spatula", "a", T0); E.applyItem(s, "golden_spatula", "b", T0);
    expect(s.spatulaUntil).toBe(T0 + 3_600_000);
    expect(E.tapValue(s, T0)).toBe(4_500n);
    expect(E.tapValue(s, T0 + 3_600_000)).toBe(1_500n);
  });
  it("서버 답을 기다리는 사이 쓸 곳이 없어져도 효과를 잃지 않는다", () => {
    const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
    E.applyItem(s, "secret_note", "n1", T0); // 연구가 먼저 끝나 버린 경우
    expect(s.credits.secret_note).toBe(1);
    E.startResearch(s, "crispy", T0 + 10);
    expect(E.tick(s, 16, T0 + 20).events).toContainEqual({ type: "research_done", id: "crispy" });
    expect(s.credits.secret_note).toBe(0);
    E.startGroup(s, T0 + 30);
    E.applyItem(s, "group_flyer", "g1", T0 + 40); // 단체 주문이 먼저 와 버린 경우
    const back = deserialize(serialize(s), T0 + 50)!;
    expect(back.credits.group_flyer).toBe(1);
    for (const w of [...s.group!.wants]) E.serveGroup(s, w, T0 + 60);
    expect(E.tick(s, 16, T0 + 100).events).toContainEqual({ type: "group_start" });
    expect(s.credits.group_flyer).toBe(0);
  });
  it("시계를 1년 앞으로 돌렸다 되돌려도 대기 시간이 정상으로 돌아온다", () => {
    const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; x.regions = 2; }), far = T0 + 365 * 86_400_000;
    E.startRush(s, far); E.startResearch(s, "crispy", far); E.armJackpot(s, far); E.tap(s, far); s.lastSeen = far;
    E.clampTimers(s, T0);
    expect(s.rushReadyAt - T0).toBeLessThanOrEqual(B.rush.ms + B.rush.cooldownMs);
    expect(s.jackpotReadyAt - T0).toBeLessThanOrEqual(B.jackpot.cooldownMs);
    expect(s.researching!.endsAt - T0).toBe(120_000);
    expect(s.lastSeen).toBe(T0);
  });
  it("쓸 수 없는 때를 알려 준다", () => {
    const s = fresh();
    expect(E.canUseItem(s, "time_fridge")).toBe("no_auto");
    expect(E.canUseItem(s, "secret_note")).toBe("no_research");
    expect(E.canUseItem(s, "group_flyer")).toBe("group_busy");
    expect(E.canUseItem(s, "nope")).toBe("unknown");
  });
});

describe("저장", () => {
  it("저장하고 읽으면 같은 상태다", () => {
    const s = rich((x) => { x.menus.yang = 12; x.staff.ato = 3; x.researching = { id: "crispy", endsAt: T0 + 5000 }; });
    for (let i = 1; i < 200; i++) { E.tick(s, 50, T0 + i * 50); E.tap(s, T0 + i * 50); }
    s.combo = 0; s.group = null; s.guest = null; s.guestAt = s.playMs; s.spark = null; s.heat = s.actAt = s.simmerUntil = s.rescueAt = 0; s.vats = newVats(); s.sauce = "mars"; s.pantry.garlic = 4; s.tried = ["garlic+soy"]; s.ride = { day: "2026-01-01", used: 2 }; s.rideBest[0] = 31; s.sauces = ["granny", "mars"];
    expect(deserialize(serialize(s), T0 + 10_000_000)).toEqual(s);
  });
  it("깨졌거나 모르는 저장은 거절하고, 이상한 값은 되돌린다", () => {
    expect(deserialize("{", T0)).toBeNull();
    expect(deserialize("null", T0)).toBeNull();
    expect(deserialize('{"v":99}', T0)).toBeNull();
    const s = deserialize(JSON.stringify({ v: 1, money: "-5n", menus: { fried: -3, yang: 1e9 }, staff: null, regions: 99, taps: "x", researching: { id: "hack", endsAt: 1 }, equip: 3 }), T0)!;
    expect(s.money).toBe(0n);
    expect(s.menus).toMatchObject({ fried: 1, yang: B.maxLevel });
    expect(s.regions).toBe(REGIONS.length);
    expect(s.researching).toBeNull();
    expect(() => E.tick(s, 16, T0)).not.toThrow();
  });
});

/** 사람처럼 놀며 ms 동안 지낸다. gap마다 한 번, aim만큼 익은 것을 건진다. gap이 0이면 손을 대지 않는다. */
function play(s: GameState, from: number, ms: number, gap: number, o: { aim?: number; until?: () => boolean } = {}) {
  const seen: E.GameEvent[] = []; let now = from, free = from;
  for (; now < from + ms && !o.until?.(); ) {
    now += 20; seen.push(...E.tick(s, 20, now).events);
    if (!gap || now < free) continue;
    const i = s.vats.findIndex((v, k) => k < E.vatsOpen(s) && !v.wait && v.p >= (o.aim ?? 1));
    if (i >= 0) { const r = E.scoop(s, i, now); if (r?.ok) { seen.push(...r.events); free = now + gap; } }
  }
  return { seen, now };
}
const quiet = (s: GameState) => { s.sparkAt = s.henAt = s.groupAt = s.guestAt = Infinity; };

describe("손님과 도감", () => {
  it("첫 손님은 바삭하게 세 번 건지면 팁을 주고 도감에 오르며, 버는 돈이 1% 늘어난다", () => {
    const s = fresh(), { seen } = play(s, T0, 20_000, 300, { until: () => s.served > 0 });
    expect(seen).toContainEqual({ type: "guest_done", gift: null, id: "farmer", won: 27_000n, byHand: true, first: true, star: false });
    expect(s.crisps).toBe(3); expect(s.guests.farmer).toBe(1); expect(E.pieceValue(s)).toBe(1_515n);
  });
  it("시킨 메뉴를 건지면 접시가 더 빨리 찬다", () => {
    const s = rich((x) => { x.menus.yang = 1; }); quiet(s); s.guest = { id: "farmer", want: "yang", need: 9, got: 0, hand: 0, until: 0 };
    cook(s, 0, 1, "yang"); expect(got(E.scoop(s, 0, T0)).wanted).toBe(true); expect(s.guest!.got).toBe(3); cook(s, 0, 1, "fried"); E.scoop(s, 0, T0); expect(s.guest!.got).toBe(5);
  });
  it("손을 떼고 있으면 가족이 대신 팔지만 팁과 도감은 늘지 않는다", () => {
    const s = fresh(); s.menus.yang = 1; s.staff.neighbor = 1; s.groupAt = Infinity;
    play(s, T0, 60_000, 0);
    expect(s.served).toBeGreaterThan(2);
    expect(E.dexTotal(s)).toBe(0);
    const only = fresh(); play(only, T0, 60_000, 0); expect(only.served).toBe(0);
  });
  it("특별한 손님은 튀기고 있을 때만 오고, 늦으면 돌아간다", () => {
    const idle = rich((x) => { x.menus.yang = 1; x.staff.neighbor = 1; x.regions = 6; x.groupAt = Infinity; });
    const a = play(idle, T0, 900_000, 0).seen.filter((e) => e.type === "guest_come") as { id: string }[];
    expect(a.length).toBeGreaterThan(30);
    expect(a.every((e) => GUESTS.find((g) => g.id === e.id)!.tier === "common")).toBe(true);
    const s = fresh(); quiet(s);
    s.guest = { id: "ibis", want: "fried", need: 22, got: 0, hand: 0, until: T0 + 20_000 };
    expect(E.tick(s, 16, T0 + 20_000).events).toContainEqual({ type: "guest_left", id: "ibis" });
    expect(s.guests.ibis).toBe(0);
  });
  it("별은 1·20·100번에 하나씩이고, 한 지점을 다 모은 것을 안다", () => {
    expect([0, 1, 19, 20, 99, 100, 5000].map(E.dexStars)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    const s = fresh();
    for (const g of GUESTS.filter((x) => x.region === 0)) { expect(E.dexComplete(s, 0)).toBe(false); s.guests[g.id] = 1; }
    expect(E.dexComplete(s, 0)).toBe(true); expect(E.dexComplete(s, 1)).toBe(false);
  });
  it("지점마다 손님이 넷이고 평범 둘·특별 하나·귀한 하나다", () => {
    REGIONS.forEach((_, i) => expect(GUESTS.filter((g) => g.region === i).map((g) => g.tier)).toEqual(["common", "common", "rare", "star"]));
  });
});

describe("황금 조각과 피버", () => {
  it("황금 조각은 제때 눌러야 한 조각 값의 40배이고, 놓쳐도 손해는 없다", () => {
    const s = fresh(); quiet(s);
    expect(E.tap(s, T0 + 10, true)).toMatchObject({ spark: false, won: 0n }); // 조각이 없으면 불만 키운다
    s.spark = { from: T0 + 20, until: T0 + 20 + F.spark.lifeMs, x: 0.5 };
    expect(E.tap(s, T0 + 500, true)).toMatchObject({ spark: true, won: 60_000n });
    expect(s.spark).toBeNull(); expect(s.sparks).toBe(1);
    s.spark = { from: T0 + 600, until: T0 + 700, x: 0.5 };
    expect(E.tap(s, T0 + 700, true)!.spark).toBe(false);
    s.spark = { from: T0 + 800, until: T0 + 2500, x: 0.5 }; // 막 튀어오른 순간에는 우연히 맞지 않는다
    expect(E.tap(s, T0 + 800 + F.spark.blindMs - 1, true)!.spark).toBe(false); expect(E.tap(s, T0 + 800 + F.spark.blindMs, true)!.spark).toBe(true);
  });
  it("피버 10초 동안은 언제 건져도 바삭하고 5배이며, 타지 않는다", () => {
    const s = fresh(); quiet(s); let n = 0, ev: E.GameEvent[] = [];
    while (!ev.some((e) => e.type === "fever_start")) { s.tapBudget = 5; cook(s, 0, 1); ev = got(E.scoop(s, 0, T0)).events; n++; }
    expect(n).toBe(Math.ceil(F.fever.full / F.fever.crisp));
    s.combo = 0; cook(s, 0, FRY.ripe); expect(got(E.scoop(s, 0, T0))).toMatchObject({ quality: "crisp", won: 75_000n });
    cook(s, 0, 1.4); s.actAt = T0; for (let t = 100; t < F.fever.ms; t += 100) E.tick(s, 100, T0 + t); expect(s.burns).toBe(0);
    expect(E.tick(s, 16, T0 + F.fever.ms).events).toContainEqual({ type: "fever_end" });
  });
});

describe("황금닭", () => {
  it("다섯 번 맞히면 큰 보상과 피버를 주고, 놓치면 다시 온다", () => {
    const s = fresh(); quiet(s); s.actAt = T0; s.henAt = 0;
    expect(E.tick(s, 16, T0 + 16).events).toContainEqual({ type: "hen_come" });
    for (let i = 1; i < 5; i++) expect(E.hitHen(s, T0 + 100 * i)!.caught).toBe(false);
    const last = E.hitHen(s, T0 + 600)!;
    expect(last.caught).toBe(true); expect(last.events).toContainEqual({ type: "fever_start" });
    expect(last.won).toBeGreaterThan(60_000n); expect(s.hen).toBeNull(); expect(s.hensCaught).toBe(1);
    s.henAt = 0; s.actAt = T0 + 1000; E.tick(s, 16, T0 + 1000);
    expect(E.tick(s, 16, T0 + 1000 + F.hen.lifeMs).events).toContainEqual({ type: "hen_gone" });
    expect(s.henAt).toBeGreaterThan(s.playMs);
  });
  it("자리를 비우면 오지 않고, 1초 20번 제한도 지킨다", () => {
    const s = fresh(); quiet(s); s.henAt = 0;
    expect(play(s, T0, 60_000, 0).seen.some((e) => e.type === "hen_come")).toBe(false);
    s.hen = { from: T0, until: T0 + 8000, hits: -1000 }; s.tapBudget = 3;
    expect([1, 2, 3, 4].map(() => !!E.hitHen(s, T0 + 1))).toEqual([true, true, true, false]);
  });
});

describe("비법 카드", () => {
  it("세 번째 메뉴를 열면 서로 다른 세 장이 나오고, 하나만 고를 수 있다", () => {
    const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
    expect(E.tick(s, 16, T0 + 16).events).toContainEqual({ type: "card_offer" });
    const [a, b, c] = s.offer; expect(new Set([a, b, c]).size).toBe(3);
    const other = CARDS.find((x) => !s.offer.includes(x.id))!.id;
    expect(E.pickCard(s, other)).toBe(false);
    const back = deserialize(serialize(s), T0)!; expect(back.offer).toEqual(s.offer); // 껐다 켜도 같은 세 장
    expect(E.pickCard(s, a!)).toBe(true); expect(E.pickCard(s, b!)).toBe(false);
    expect(E.tick(s, 16, T0 + 32).events.some((e) => e.type === "card_offer")).toBe(false);
    s.regions = 2; E.tick(s, 16, T0 + 48); expect(s.offer).toHaveLength(3); expect(s.offer).not.toContain(a);
  });
  it("카드는 적힌 대로 힘을 낸다", () => {
    const mk = (...cards: GameState["cards"]) => rich((x) => { x.menus.yang = x.menus.soy_hot = 1; x.staff.neighbor = 3; x.cards = cards; quiet(x); });
    const K = F.card, big = (n: number) => BigInt(n), desc = (id: string) => CARDS.find((c) => c.id === id)!.desc;
    expect(E.tapValue(mk("strong_arm"), T0) * 10n).toBe(E.tapValue(mk(), T0) * big(K.hand * 10));
    expect(E.autoPerSec(mk("quick_family")) * 10n).toBe(E.autoPerSec(mk()) * big(K.family * 10));
    expect(E.quote(mk("bargain"), { kind: "menu", id: "yang" }, 1).cost).toBe((E.quote(mk(), { kind: "menu", id: "yang" }, 1).cost * big(100 - K.menuOff)) / 100n);
    expect(E.offline(mk("night_shift"), T0 + 3_600_000)!.won * 10n).toBe(E.offline(mk(), T0 + 3_600_000)!.won * big(K.night * 10));
    const st = mk("scholar"); E.startResearch(st, "crispy", T0); expect(st.researching!.endsAt).toBe(T0 + 120_000 / K.research);
    expect(E.sparkMult(mk("sharp_eye"))).toBe(E.sparkMult(mk()) * big(K.spark));
    const fever = (s: GameState) => { E.addFever(s, F.fever.full, T0, []); return [s.feverUntil - T0, Number(E.feverMult(s, T0))]; };
    expect(fever(mk("hot_fever"))).toEqual([F.fever.ms * K.feverX, F.fever.mult * K.feverMult]); expect(fever(mk())).toEqual([F.fever.ms, F.fever.mult]);
    expect(E.comboPermille(mk("long_combo"), 150)).toBe(4000);
    const tip = (...c: GameState["cards"]) => { const s = mk(...c); s.guest = { id: "ibis", want: "fried", need: 22, got: 21, hand: 21, until: T0 + 9000 }; cook(s, 0, 1); return (got(E.scoop(s, 0, T0)).events.find((e) => e.type === "guest_done") as { won: bigint }).won; };
    expect(tip("big_tip")).toBe(tip() * big(K.tip)); expect(tip("famous")).toBe(tip() * big(K.specialTip));
    // 화면에 적힌 숫자와 실제 힘이 같다
    for (const [id, n] of [["strong_arm", `${K.hand}배`], ["quick_family", `${K.family}배`], ["night_shift", `${K.night}배`], ["scholar", `${K.research}배`], ["sharp_eye", `${K.spark}배`], ["party_host", `${K.group}배`], ["famous", `팁도 ${K.specialTip}배`], ["famous", `${K.special}배 자주`], ["big_tip", `${K.tip}배`], ["hen_friend", `보상 ${K.hen}배`], ["hen_friend", `${1 / K.henGap}배 자주`], ["hot_fever", `${K.feverX}배 길고 ${K.feverMult}배`], ["long_combo", `${K.comboTier[0]}콤보부터 ${K.comboTier[1] / 1000}배`], ["bargain", "절반"]] as const) expect(desc(id)).toContain(n);
  });
  it("연구를 다 마치면 연구 카드는 나오지 않는다", () => {
    for (let seed = 1; seed < 60; seed++) { const s = newState(T0, seed); s.menus.soy_hot = 1; for (const k of Object.keys(s.research)) s.research[k as "crispy"] = 10; E.tick(s, 16, T0); expect(s.offer).toHaveLength(3); expect(s.offer).not.toContain("scholar"); }
  });
});

describe("라이벌 대결", () => {
  const ready = (i = 0) => rich((x) => { x.stories = x.regions = i + 1; x.rivals = i; x.cards = CARDS.slice(0, i).map((c) => c.id); x.groupAt = Infinity; });
  it("이야기를 마쳐야 도전장이 온다", () => { const s = rich(); expect(E.rivalReady(s)).toBe(false); expect(E.startBattle(s, T0)).toBe(false); });
  it("초읽기 동안에는 건질 수 없고, 먼저 채우면 이긴다", () => {
    const s = ready(); s.taps = 9; E.startBattle(s, T0);
    s.vats[0] = { menu: "fried", p: 1, wait: 0 }; expect(E.scoop(s, 0, T0 + 1000)).toBeNull(); expect(s.battle!.points).toBe(0);
    const { seen } = play(s, T0, 40_000, 350, { until: () => !s.battle });
    expect(seen.find((e) => e.type === "battle_end")).toMatchObject({ index: 0, won: true });
    expect(s).toMatchObject({ rivals: 1, trophies: 1, battle: null }); expect(E.rivalReady(s)).toBe(false);
  });
  it("가만히 있으면 지고, 질수록 쉬워지지만 끝없이 쉬워지지는 않는다", () => {
    const s = ready(), goals: number[] = [];
    for (let i = 0; i < 12; i++) { const t = T0 + i * 100_000; E.startBattle(s, t); goals.push(s.battle!.goal); expect(play(s, t, 40_000, 0, { until: () => !s.battle }).seen).toContainEqual({ type: "battle_end", index: 0, won: false, reward: 0n }); }
    expect(goals[1]!).toBeLessThan(goals[0]!); expect(goals.at(-1)).toBe(Math.round(RIVALS[0]!.goal * 1000 * F.battle.minEase)); expect(s.rivals).toBe(0);
  });
  it("여섯 상대 모두 때를 맞추면 이길 수 있고, 익자마자 아무 때나 건지면 첫 판에 이길 수 없다", () => {
    const fight = (i: number, aim: number, most: number) => { const s = ready(i); s.taps = 9; for (const m of MENUS) if (m.region <= i) s.menus[m.id] = 1; let tries = 0; while (s.rivals === i && tries < most) { tries++; const t = T0 + tries * 100_000; E.startBattle(s, t); play(s, t, 40_000, 400, { aim, until: () => !s.battle }); } return s.rivals > i; };
    RIVALS.forEach((_, i) => { expect(fight(i, 1, 3), `상대 ${i} 바삭하게`).toBe(true); expect(fight(i, FRY.ripe, 1), `상대 ${i} 아무 때나`).toBe(false); });
  });
  it("태우면 점수가 깎이지만 0 밑으로 내려가지 않는다", () => {
    const s = ready(); s.taps = 9; E.startBattle(s, T0); const t = T0 + 4000; s.battle!.points = 5_000; s.vats = [1.49, 0, 0].map((p) => ({ menu: "fried" as const, p, wait: 0 }));
    E.tick(s, 100, t); expect(s.battle!.points).toBe(5_000 - F.battle.burnt * 1000); s.vats[1]!.p = 1.49; E.tick(s, 100, t + 100); expect(s.battle!.points).toBe(0);
  });
  it("대결 중에는 손님·단체 주문·황금닭이 끼어들지 않는다", () => {
    const s = ready(); s.menus.yang = 1; s.groupAt = s.henAt = 0; E.startBattle(s, T0);
    const { seen } = play(s, T0, 20_000, 2_000);
    expect(seen.some((e) => ["group_start", "guest_come", "hen_come"].includes(e.type))).toBe(false);
  });
  it("창을 여는 동안 시간이 멈추고, 앱을 끄면 진 것으로 치지 않는다", () => {
    const s = ready(); E.startBattle(s, T0); const end = s.battle!.endsAt;
    E.holdTimers(s, 5000); expect(s.battle!.endsAt).toBe(end + 5000);
    const back = deserialize(serialize(s), T0 + 9000)!; expect(back.battle).toBeNull(); expect(back.battleLosses).toBe(0); expect(E.rivalReady(back)).toBe(true);
  });
});

describe("세 가지 단체 주문", () => {
  const ready = () => rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
  it("순서 외우기는 3.5초 뒤 가려지고 보상이 두 배다", () => {
    const s = ready(); E.startGroup(s, T0, "memory");
    expect(E.orderVisible(s, 0, T0 + 3000)).toBe(true); expect(E.orderVisible(s, 0, T0 + 3600)).toBe(false);
    const n = ready(); E.startGroup(n, T0, "normal"); const unit = E.groupUnit(s, T0), m = s.money;
    for (const w of [...s.group!.wants]) E.serveGroup(s, w, T0 + 4000);
    expect(s.money - m).toBeGreaterThanOrEqual(unit * BigInt(2 * (5 * B.group.eachMult + 2 * B.group.clearMult)) - 10n);
  });
  it("피버나 귀한 손님이 있으면 끝난 뒤에 오고, 주문 중에는 콤보와 피버 시간이 멈춘다", () => {
    const s = ready(); s.cards = ["famous"]; s.offer = []; s.actAt = T0; s.sparkAt = s.henAt = s.guestAt = Infinity; s.groupAt = 0; s.feverUntil = T0 + 1000;
    E.tick(s, 16, T0 + 500); expect(s.group).toBeNull(); E.tick(s, 16, T0 + 1000); expect(s.group).not.toBeNull();
    s.combo = 120; s.comboAt = T0 + 1000; for (let t = 1100; t <= 6000; t += 100) E.tick(s, 100, T0 + t);
    expect(s.combo).toBe(120);
    const g = ready(); g.groupAt = 0; g.sparkAt = g.henAt = Infinity; g.guest = { id: "ibis", want: "fried", need: 22, got: 0, hand: 0, until: T0 + 9000 };
    E.tick(g, 16, T0 + 16); expect(g.group).toBeNull();
  });
  it("빨리빨리는 아홉 개이고 15초다", () => { const s = ready(); E.startGroup(s, T0, "speed"); expect(s.group!.wants).toHaveLength(9); expect(s.group!.endsAt).toBe(T0 + 15_000); });
});

describe("옛 저장", () => {
  it("재미 요소가 없던 저장도 그대로 이어진다", () => {
    const old = JSON.parse(serialize(rich((x) => { x.regions = 3; x.stories = 2; x.menus.yang = 9; }))) as Record<string, unknown>;
    for (const k of ["feverGauge", "feverUntil", "guest", "guestAt", "guests", "spark", "sparkAt", "sparks", "hen", "henAt", "hensCaught", "cards", "offer", "rivals", "trophies", "battle", "battleLosses", "music", "served", "helpMs", "sauces", "sauce", "pantry", "tried", "ride", "rides", "rideBest", "vats", "actAt", "tapScoop"]) delete old[k];
    const s = deserialize(JSON.stringify(old), T0)!;
    expect(s).toMatchObject({ regions: 3, rivals: 2, trophies: 2, cards: [], battle: null, music: true, sauces: [], sauce: "", tapScoop: false });
    expect(INGREDIENTS.map((x) => s.pantry[x.id])).toEqual(INGREDIENTS.map((x) => (x.region < 3 ? PANTRY.start : 0))); // 이미 연 지점의 재료를 한 번 채워 준다
    expect(() => play(s, T0, 30_000, 400)).not.toThrow();
  });
  it("이상한 값이 들어와도 되돌린다", () => {
    const s = deserialize(JSON.stringify({ v: 1, guests: { farmer: -3, nope: 9 }, cards: ["strong_arm", "strong_arm", "hack"], offer: ["hack"], rivals: 99, trophies: -1, feverUntil: 1e18, feverGauge: 1e9, sauces: ["mars", "hack", "mars"], sauce: "granny", pantry: { garlic: 1e9, soy: -4, nope: 1 }, tried: [1, "a+b"], ride: { day: "x", used: 99 }, rideBest: ["a", 5], vats: "no" }), T0)!;
    expect(s.guests.farmer).toBe(0); expect(s.cards).toEqual(["strong_arm"]); expect(s.offer).toEqual([]); expect(s.rivals).toBeLessThanOrEqual(s.regions); expect(s.trophies).toBe(0);
    expect(s).toMatchObject({ sauces: ["mars"], sauce: "", tried: ["a+b"], ride: { day: "x", used: RIDE.perDay }, rideBest: [0, 5, 0, 0, 0, 0] }); expect(s.pantry).toMatchObject({ garlic: PANTRY.max, soy: 0 }); expect(s.vats).toHaveLength(3);
    E.clampTimers(s, T0);
    expect(s.feverUntil).toBeLessThanOrEqual(T0 + 60_000); expect(s.feverGauge).toBeLessThanOrEqual(F.fever.full);
  });
});

describe("양념 조합", () => {
  const ready = (regions = 1) => rich((x) => { x.menus.yang = 1; x.regions = regions; for (const i of INGREDIENTS) x.pantry[i.id] = 9; });
  it("조합과 단서는 모두 다르고, 지금 지점까지의 재료로 풀 수 있다", () => {
    expect(new Set(SAUCES.map((x) => E.mixKey(x.mix))).size).toBe(SAUCES.length); expect(new Set(SAUCES.map((x) => x.clue)).size).toBe(SAUCES.length);
    REGIONS.forEach((_, i) => { const mine = SAUCES.slice(i * 4, i * 4 + 4); expect(mine).toHaveLength(4); for (const x of mine) expect(Math.max(...x.mix.map((m) => INGREDIENTS.find((q) => q.id === m)!.region)), x.id).toBe(i); });
    for (const x of SAUCES) { expect(x.mix.length === 3, x.id).toBe(x.clue.startsWith("세 가지")); expect(sauceText(x)).toContain(`${x.plus / 10}%`); }
  });
  it("맞히면 찾고 재료를 하나씩 쓰며, 순서는 상관없다", () => {
    const s = ready(); const before = E.pieceValue(s);
    expect(E.mix(s, ["honey", "garlic"])).toEqual({ type: "found", id: "garlic_honey" });
    expect(s.pantry).toMatchObject({ garlic: 8, honey: 8, soy: 9 }); expect(E.pieceValue(s)).toBe((before * 102n) / 100n);
    expect(E.mix(s, ["garlic", "honey"])).toEqual({ type: "again", id: "garlic_honey" }); expect(s.pantry.garlic).toBe(8);
  });
  it("틀리면 보고 있는 단서와 얼마나 맞는지 알려 주고, 같은 조합을 또 섞어도 재료를 쓰지 않는다", () => {
    const s = ready();
    expect(E.mix(s, ["garlic", "soy"], "granny")).toEqual({ type: "miss", same: 2, need: 3, tried: false });
    expect(E.mix(s, ["soy", "garlic"], "soy_honey")).toEqual({ type: "miss", same: 1, need: 2, tried: true }); expect(s.pantry).toMatchObject({ garlic: 8, soy: 8 });
    expect(E.mix(s, ["chili", "garlic", "honey"], "granny")).toMatchObject({ same: 2, need: 3 }); expect(E.mix(s, ["chili", "soy"], "garlic_honey")).toMatchObject({ same: 0, need: 2 });
    expect(E.mix(s, ["honey", "chili"])).toEqual({ type: "miss", same: 0, need: 0, tried: false }); expect(E.mix(s, ["garlic", "honey"], "granny")).toMatchObject({ type: "found", id: "garlic_honey" });
  });
  it("재료가 없거나 가짓수가 틀리면 아무 일도 없다", () => {
    const s = ready(); s.pantry.soy = 0; const before = serialize(s);
    for (const list of [["garlic"], ["garlic", "garlic"], ["garlic", "chili", "honey", "salt"], ["soy", "honey"]] as IngId[][]) expect(E.mix(s, list)).toBeNull();
    expect(serialize(s)).toBe(before); expect(E.mix(fresh(), ["garlic", "honey"])).toBeNull();
  });
  it("찾은 양념 하나만 바를 수 있고, 적힌 만큼 힘을 낸다", () => {
    const wear = (id: (typeof SAUCES)[number]["id"] | "") => { const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; x.staff.neighbor = 3; x.sauces = SAUCES.map((q) => q.id); }); quiet(s); expect(E.wearSauce(s, id)).toBe(true); return s; }, none = wear("");
    expect(E.wearSauce(fresh(), "mars")).toBe(false);
    expect(E.tapValue(wear("garlic_honey"), T0)).toBe((E.tapValue(none, T0) * 12n) / 10n);
    expect(Number(E.autoPerSec(wear("mars"))) / Number(E.autoPerSec(none))).toBeCloseTo(1.7, 3);
    expect(E.cookSpeed(wear("chili_garlic"), T0)).toBeCloseTo(1.2); const w = (s: GameState) => { const [a, b] = E.crispRange(s); return b - a; }; expect(w(wear("granny")) / w(none)).toBeCloseTo(1.3);
    const o = (s: GameState) => Number(E.offline(s, T0 + 3_600_000)!.won); expect(o(wear("sea_soy")) / o(none)).toBeCloseTo(1.25, 2);
    const g = (s: GameState) => { E.startGroup(s, T0, "normal"); return Number(E.serveGroup(s, s.group!.wants[0]!, T0)!.won); }; expect(g(wear("yuzu_salt")) / g(none)).toBeCloseTo(1.9, 2);
    const f = (s: GameState) => { E.addFever(s, 10, T0, []); return s.feverGauge; }; expect(f(wear("sweet_hot"))).toBe(15);
    const ride = (s: GameState) => Number(E.finishRide(s, { region: 0, coins: 10, stars: 3, got: [] }, true, T0).won); expect(ride(wear("potato_butter")) / ride(wear(""))).toBeCloseTo(2, 3);
  });
  it("양념치킨과 지점을 열 때, 손님이 다녀갈 때 재료가 생긴다", () => {
    const s = rich(); expect(E.mixOpen(s)).toBe(false); E.buy(s, { kind: "menu", id: "yang" }); expect(s.pantry).toMatchObject({ garlic: 3, chili: 3, honey: 3, soy: 3, salt: 0 });
    s.stories = s.rivals = 1; E.openRegion(s); expect(s.pantry).toMatchObject({ salt: 3, seaweed: 3, cheese: 0 });
    quiet(s); s.guest = { id: "ibis", want: "fried", need: 2, got: 1, hand: 1, until: T0 + 9000 }; const sum = () => Object.values(s.pantry).reduce((a, b) => a + b, 0), n = sum(); cook(s, 0, 1); const e = got(E.scoop(s, 0, T0)).events.find((x) => x.type === "guest_done")!;
    expect(e).toMatchObject({ gift: { n: 4 } }); expect(sum()).toBe(n + 4);
  });
});

describe("배달 달리기", () => {
  it("하루 세 번이고 한국 시간 0시에 다시 채워지며, 그 뒤는 보상 없는 연습이다", () => {
    const s = rich(); expect(E.startRide(s, T0)).toBeNull(); s.staff.neighbor = 1;
    for (let i = 0; i < 3; i++) expect(E.startRide(s, T0)).toEqual({ paid: true });
    expect(E.ridesLeft(s, T0)).toBe(0); expect(E.startRide(s, T0)).toEqual({ paid: false });
    const m = s.money; expect(E.finishRide(s, { region: 0, coins: 50, stars: 3, got: ["honey"] }, false, T0)).toEqual({ won: 0n, best: true }); expect(s.money).toBe(m); expect(s.pantry.honey).toBe(0);
    expect(E.ridesLeft(s, Date.UTC(2026, 0, 1, 15, 0))).toBe(3);
    expect(E.ridesLeft(deserialize(serialize(s), T0)!, T0)).toBe(0); // 껐다 켜도 그대로
    const day = 86_400_000; for (let i = 0; i < 3; i++) E.startRide(s, T0 + day); expect(E.ridesLeft(s, T0)).toBe(0); expect(E.startRide(s, T0)).toEqual({ paid: false }); expect(E.ridesLeft(s, T0 + day)).toBe(0); // 시계를 앞뒤로 돌려도 늘지 않는다
    s.ride.day = "2099-01-01"; E.clampTimers(s, T0); expect(E.ridesLeft(s, T0 + day)).toBe(3); // 크게 틀렸던 시계는 풀어 준다
  });
  it("도착하면 동전과 별만큼 벌고 재료를 받는다", () => {
    const s = rich((x) => { x.staff.neighbor = 1; }), m = s.money, unit = E.groupUnit(s, T0);
    expect(E.finishRide(s, { region: 0, coins: 20, stars: 3, got: ["honey", "honey", "soy"] }, true, T0)).toEqual({ won: unit * BigInt(20 * RIDE.coin + 3 * RIDE.star), best: true });
    expect(s.money - m).toBe(unit * BigInt(20 * RIDE.coin + 3 * RIDE.star)); expect(s.pantry).toMatchObject({ honey: 2, soy: 1 }); expect(s.rides).toBe(1);
  });
  /** 가까운 줄의 빈 길로 0.13초에 한 칸씩만 옮기는 손님 */
  const careful = (region: number, seed: number) => {
    const r = newRide(region, seed), bad = (x: (typeof r.things)[number]) => x.kind === "block" && !x.gone && !(x.trick && (region === 2 || region === 3)), lanes = (x: (typeof r.things)[number]) => x.walk ?? [x.lane], far = (x: (typeof r.things)[number]) => (x.trick && region === 4 ? x.y / RIDE.fast : x.y); // 급한 것도 제 줄과 함께 닿는다
    for (let t = 0; !r.done; ) {
      t += 16; rideStep(r, 16); if (t % 128 >= 16) continue;
      const near = r.things.filter((x) => bad(x) && x.y > -10).sort((a, b) => far(a) - far(b)), y = near[0] ? far(near[0]) : 999, row = near.filter((x) => Math.abs(far(x) - y) < 6).flatMap(lanes), here = r.things.filter((x) => bad(x) && x.y > -12 && x.y < 14).flatMap(lanes);
      const want = [0, 1, 2].filter((l) => !row.includes(l)).sort((a, b) => Math.abs(a - r.lane) - Math.abs(b - r.lane))[0]!, dir = Math.sign(want - r.lane) as -1 | 0 | 1; if (dir && !here.includes(r.lane + dir)) steer(r, dir);
    }
    return r;
  };
  it("30초에 끝나고, 여섯 길 모두 부딪히지 않고 지나갈 수 있다", () => {
    for (let region = 0; region < 6; region++) { let clean = 0; for (let seed = 1; seed <= 60; seed++) { const r = careful(region, seed); clean += +(r.warm === RIDE.warmth); expect(r.t).toBeGreaterThanOrEqual(RIDE.ms); expect(r.t).toBeLessThan(RIDE.ms + 20); } expect(clean, `길 ${region}`).toBeGreaterThanOrEqual(58); }
  });
  it("길마다 다른 일이 일어난다", () => {
    const seen = (region: number) => { const all = new Set<string>(); for (let seed = 1; seed < 12; seed++) { const r = newRide(region, seed); while (!r.done) { const t = r.things.find((x) => x.trick && !x.gone && x.y < 26 && x.y > 11); if (t) { const d = Math.sign(Math.round(t.lane) - r.lane) as -1 | 0 | 1; if (d) steer(r, d); } if (r.things.some((x) => x.walk)) all.add("walk"); for (const e of rideStep(r, 16)) all.add(e.type); } } return all; };
    expect(ROADS.map((x) => x.trick)).toEqual(["slide", "walk", "fly", "double", "fast", "drop"]); expect(seen(0)).toContain("slide"); expect(seen(1)).toContain("walk"); expect(seen(2)).toContain("fly"); expect(seen(3)).toContain("bonus"); expect(seen(4)).not.toContain("fly");
  });
  it("부딪히면 식고 잠깐은 다시 부딪히지 않으며, 다 식어도 별 하나는 받는다", () => {
    const r = newRide(5, 5); const hits: number[] = [];
    while (!r.done) { if (r.things.some((x) => x.kind === "block" && !x.gone && x.y < 30 && x.y > 12)) { const b = r.things.find((x) => x.kind === "block" && !x.gone && x.y < 30 && x.y > 12)!; const d = Math.sign(b.lane - r.lane) as -1 | 0 | 1; if (d) steer(r, d); } if (rideStep(r, 16).some((e) => e.type === "hit")) hits.push(r.t); }
    expect(hits.length).toBeGreaterThan(3); for (let i = 1; i < hits.length; i++) expect(hits[i]! - hits[i - 1]!).toBeGreaterThanOrEqual(RIDE.hurtMs); expect(r.warm).toBe(0); expect(rideStars(r)).toBe(1);
  });
  it("길 끝에서는 옆으로 더 나가지 않고, 같은 씨앗은 같은 길이다", () => {
    const r = newRide(0, 1); expect(steer(r, 1)).toBe(true); expect(steer(r, 1)).toBe(false); expect(r.lane).toBe(2);
    const run = (dt: number) => { const q = newRide(2, 9); while (!q.done) rideStep(q, dt); return [q.coins, q.warm, q.rows]; }; expect(run(16)).toEqual(run(16)); expect(ROADS).toHaveLength(REGIONS.length);
  });
});
